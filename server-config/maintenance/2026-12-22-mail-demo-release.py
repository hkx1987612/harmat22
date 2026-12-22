"""Manager mailbox synthetic reader only. No IMAP, message send or model calls."""
import argparse
import json
from pathlib import Path
import re
import runpy
import shlex
import stat
import subprocess
import time
import uuid

HERE=Path(__file__).resolve().parent
UI=runpy.run_path(str(HERE/"2026-12-15-deploy-mailbox-ui.py"))
SEND,H,Q,ROOT,DIR,WEB=(UI[k] for k in ("SEND","H","Q","ROOT","DIR","WEB"))
require,digest,norm=(WEB[k] for k in ("require","digest","norm"))
BASE="433055e646eddd6091a0ec31da6c401bf393772c"
PREFIX=H["BACKUPS"]+"/mail-assistant-20261222-"
MAIN="mailbox-web.php"
EXTRA=("mailbox-ai-samples.php","mailbox-ai-demo.php")
FILES=EXTRA+(MAIN,)


def protected(remote):
    paths=[p for name,p in WEB["PATHS"].items() if name!=MAIN]
    paths.extend(DIR+"/"+n for n in ("harmat-sales-manager.php","mailbox-uploads.php","mailbox-uploads.js",
                                      "mailbox-format.php","mailbox-format.js","crm-app-update.php"))
    return digest(remote.run("sha256sum -- "+" ".join(map(shlex.quote,paths))).encode())


def backup(remote):
    old=remote.read(DIR+"/"+MAIN)
    base=subprocess.check_output(["git","show",BASE+":"+WEB["source"](MAIN)],cwd=ROOT)
    require(norm(old)==norm(base),"Unexpected live mailbox changes")
    require(all(Q["missing"](remote,DIR+"/"+f) for f in EXTRA),"Helper already present")
    info=remote.info(DIR+"/"+MAIN)
    path=PREFIX+time.strftime("%H%M%SZ",time.gmtime())+"-"+uuid.uuid4().hex[:8]
    remote.mkdir(path)
    rec={"before":digest(old),"protected":protected(remote),
         "metadata":[stat.S_IMODE(info.st_mode),info.st_uid,info.st_gid]}
    remote.write_new(path+"/"+MAIN,old)
    remote.write_new(path+"/before.json",json.dumps(rec).encode())
    require(load(remote,path)==rec,"Snapshot verification failed")
    print("BACKUP="+path,flush=True)


def load(remote,path):
    require(re.fullmatch(re.escape(PREFIX)+r"\d{6}Z-[a-f0-9]{8}",path),"Bad backup path")
    remote.directory(path,private=True)
    rec=json.loads(remote.read(path+"/before.json",private=True))
    require(digest(remote.read(path+"/"+MAIN,private=True))==rec["before"],"Invalid backup")
    return rec


def verify(remote,rec,hashes):
    require(protected(remote)==rec["protected"],"Unexpected change outside assistant")
    for f in FILES:
        require(digest(remote.read(DIR+"/"+f))==hashes[f],"Wrong file: "+f)
    SEND["STYLE"]["check_web"](remote,remote.read(DIR+"/mailbox-web.css"))
    code=(HERE/"2026-12-15-test-mailbox-ui.php").read_text(encoding="utf-8").split("// START SERVER FIXTURE",1)[1]
    code=code.replace("echo json_encode($bundle,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE);",
                      "echo base64_encode(gzencode(json_encode($bundle,JSON_THROW_ON_ERROR|JSON_UNESCAPED_UNICODE)));")
    data=remote.run(H["WP"]+" eval "+shlex.quote(code)+" --skip-plugins --skip-themes")
    html=UI["gzip"].decompress(UI["base64"].b64decode(data,validate=True))
    subprocess.run(["node",str(HERE/"2026-12-22-test-mail-demo.cjs"),"--from-stdin"],input=html,check=True,cwd=ROOT)
    print("PASS deployed markup, protected files, access, read-only and login gates")


def restore(remote,path,rec,hashes):
    for f in reversed(FILES):
        target=DIR+"/"+f
        if f in EXTRA and Q["missing"](remote,target):
            continue
        data=remote.read(target)
        if f==MAIN and digest(data)==rec["before"]:
            continue
        require(digest(data)==hashes[f],"Rollback refused for unexpected changes: "+f)
        if f==MAIN:
            SEND["activate"](remote,f,remote.read(path+"/"+f,private=True),hashes[f],rec["metadata"],uuid.uuid4().hex)
        else:
            remote.remove_owned(target,data)
    require(digest(remote.read(DIR+"/"+MAIN))==rec["before"],"Restore mismatch")
    print("Restored prior mailbox view")


def deploy(remote,path,rec):
    require(protected(remote)==rec["protected"] and digest(remote.read(DIR+"/"+MAIN))==rec["before"],"Live drift")
    require(all(Q["missing"](remote,DIR+"/"+f) for f in EXTRA),"Helper path in use")
    data={f:norm((ROOT/WEB["source"](f)).read_bytes()) for f in FILES}
    hashes={f:digest(b) for f,b in data.items()}
    require(hashes[MAIN]!=rec["before"],"No view change")
    remote.write_new(path+"/candidate.json",json.dumps(hashes).encode())
    try:
        for f in FILES:
            SEND["activate"](remote,f,data[f],rec["before"] if f==MAIN else None,rec["metadata"],uuid.uuid4().hex)
        verify(remote,rec,hashes)
    except Exception:
        restore(remote,path,rec,hashes)
        raise


if __name__=="__main__":
    parser=argparse.ArgumentParser()
    group=parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--backup",action="store_true")
    for task in ("deploy","verify","rollback"):
        group.add_argument("--"+task,metavar="BACKUP")
    args=parser.parse_args()
    client=H["Remote"]()
    try:
        client.directory(DIR)
        client.mkdir(Q["LOCK"])
        try:
            if args.backup:
                backup(client)
            else:
                folder=args.deploy or args.verify or args.rollback
                saved=load(client,folder)
                if args.deploy:
                    deploy(client,folder,saved)
                else:
                    manifest=json.loads(client.read(folder+"/candidate.json",private=True))
                    require(set(manifest)==set(FILES),"Scope mismatch")
                    if args.verify:
                        verify(client,saved,manifest)
                    else:
                        restore(client,folder,saved,manifest)
        finally:
            client.rmdir(Q["LOCK"])
    finally:
        client.close()
