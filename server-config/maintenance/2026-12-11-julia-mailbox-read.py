#!/usr/bin/env python3
"""Read the fixed Julia Maildir without touching its flags, folders or delivery."""
import hashlib
import heapq
import json
import os
import re
import signal
import stat
import sys
from contextlib import ExitStack
from email import policy
from email.parser import BytesHeaderParser, BytesParser
from html.parser import HTMLParser

ROOT = "/home/harmath2/mail/harmat22.hu/julia"
PAGE_SIZE = 30
INDEX_LIMIT = 300
MAX_FILES = 12000
MAX_HEADER = 65536
MAX_MAIL = 12 * 1024 * 1024
MAX_BODY = 18000
MAX_ATTACHMENT = 8 * 1024 * 1024
MAX_ATTACHMENTS = 20
PREVIEW_TYPES = {"application/pdf": "pdf", "image/jpeg": "jpg", "image/png": "png",
                 "image/webp": "webp", "image/gif": "gif"}


class PlainHTML(HTMLParser):
    BLOCKS = {"p", "br", "div", "li", "tr", "h1", "h2", "h3", "blockquote"}
    HIDDEN = {"head", "style", "script", "template", "noscript"}

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.hidden = []

    def handle_starttag(self, tag, attrs):
        if tag in self.HIDDEN:
            self.hidden.append(tag)
        elif tag in self.BLOCKS and not self.hidden:
            self.parts.append("\n")

    def handle_endtag(self, tag):
        if self.hidden and self.hidden[-1] == tag:
            self.hidden.pop()
        elif tag in self.BLOCKS and not self.hidden:
            self.parts.append("\n")

    def handle_data(self, data):
        if not self.hidden:
            self.parts.append(data)


def directory(stack, path, parent=None):
    fd = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW, dir_fd=parent)
    stack.callback(os.close, fd)
    if os.fstat(fd).st_uid != os.geteuid():
        raise OSError("unexpected mail directory owner")
    return fd


def candidates(path, fd, seen):
    # Python 3.6 scandir does not accept a directory fd; file reads still use it.
    with os.scandir(path) as entries:
        for entry in entries:
            seen[0] += 1
            if seen[0] > MAX_FILES:
                raise OSError("scan limit reached")
            try:
                info = os.stat(entry.name, dir_fd=fd, follow_symlinks=False)
            except FileNotFoundError:
                continue
            if stat.S_ISREG(info.st_mode) and info.st_uid == os.geteuid():
                yield info.st_mtime_ns, entry.name, fd


def open_mail(name, fd):
    file_fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=fd)
    info = os.fstat(file_fd)
    if not stat.S_ISREG(info.st_mode) or info.st_uid != os.geteuid():
        os.close(file_fd)
        raise OSError("unexpected mail file")
    return os.fdopen(file_fd, "rb")


def read_header(stream):
    raw = bytearray()
    while len(raw) < MAX_HEADER:
        line = stream.readline(MAX_HEADER - len(raw))
        if line in (b"", b"\n", b"\r\n"):
            return BytesHeaderParser(policy=policy.default).parsebytes(bytes(raw))
        raw.extend(line)
    raise ValueError("header limit reached")


def field(message, name):
    try:
        value = str(message[name] or "")
    except (ValueError, IndexError, TypeError):
        return ""
    return " ".join(value[:1000].split())[:250]


def read_message(stream):
    stream.seek(0)
    data = stream.read(MAX_MAIL + 1)
    if len(data) > MAX_MAIL:
        return None
    return BytesParser(policy=policy.default).parsebytes(data)


def read_body(message):
    part = message.get_body(preferencelist=("plain", "html"))
    if part is None:
        return None, False
    try:
        value = part.get_content(errors="replace")
    except LookupError:
        value = (part.get_payload(decode=True) or b"").decode("utf-8", "replace")
    if not isinstance(value, str):
        return None, False
    if part.get_content_subtype() == "html":
        html = PlainHTML()
        html.feed(value)
        html.close()
        value = re.sub(r"\n[ \t\r\n]*\n", "\n\n", "".join(html.parts))
    value = value.strip()
    return value[:MAX_BODY] or None, len(value) > MAX_BODY


def preview_parts(message):
    remaining = [160]
    parts = {}

    def visit(part, index="", depth=0):
        remaining[0] -= 1
        if remaining[0] < 0 or depth > 8 or len(parts) >= MAX_ATTACHMENTS:
            return
        if part.get_content_maintype() == "multipart":
            for i, child in enumerate(part.iter_parts(), start=1):
                if i > 50 or remaining[0] <= 0 or len(parts) >= MAX_ATTACHMENTS:
                    break
                visit(child, index + "." + str(i) if index else str(i), depth + 1)
            return
        name = " ".join((part.get_filename() or "")[:300].split())[:150]
        mime = part.get_content_type()
        if mime == "image/jpg":
            mime = "image/jpeg"
        if mime == "application/octet-stream":
            ext = os.path.splitext(name)[1].lower().lstrip(".")
            mime = next((kind for kind, suffix in PREVIEW_TYPES.items()
                         if suffix == ("jpg" if ext == "jpeg" else ext)), "")
        if mime not in PREVIEW_TYPES:
            return
        part_id = index or "1"
        parts[part_id] = ({"id": part_id, "type": mime, "name": name}, part)

    visit(message)
    return parts


def scan(folder, ref, page, root=ROOT, attachment="", headers_only=False):
    if folder not in ("inbox", "sent") or not 1 <= page <= 400:
        raise ValueError("invalid view")
    if ref and not re.fullmatch(r"[a-f0-9]{64}", ref):
        raise ValueError("invalid reference")
    if attachment and (not ref or not re.fullmatch(r"[1-9][0-9]?(?:\.[1-9][0-9]?){0,7}", attachment)):
        raise ValueError("invalid attachment")
    if headers_only and (ref or page != 1 or attachment):
        raise ValueError("invalid header index")
    with ExitStack() as stack:
        root_fd = directory(stack, root)
        if folder == "sent":
            base, base_fd = os.path.join(root, ".Sent"), directory(stack, ".Sent", root_fd)
        else:
            base, base_fd = root, root_fd
        seen = [0]
        dirs = [(sub, directory(stack, sub, base_fd)) for sub in ("cur", "new")]
        entries = (item for sub, fd in dirs for item in candidates(os.path.join(base, sub), fd, seen))
        limit = INDEX_LIMIT if headers_only else page * PAGE_SIZE
        latest = heapq.nlargest(limit + 1, entries)
        result = {"rows": [], "message": None, "has_next": len(latest) > limit}
        start = 0 if headers_only else limit - PAGE_SIZE
        for position, (_, name, fd) in enumerate(latest[start:limit], start=start):
            key = hashlib.sha256(os.fsencode(name.split(":2,", 1)[0])).hexdigest()
            if attachment and key != ref:
                continue
            try:
                with open_mail(name, fd) as stream:
                    header = read_header(stream)
                    row = {"ref": key, "subject": field(header, "Subject"), "from": field(header, "From"),
                           "to": field(header, "To"), "date": field(header, "Date")}
                    if headers_only:
                        row["page"] = position // PAGE_SIZE + 1
                    result["rows"].append(row)
                    if key == ref:
                        parts = {}
                        try:
                            message = read_message(stream)
                            parts = preview_parts(message) if message is not None else {}
                            if attachment:
                                entry = parts.get(attachment)
                                if entry is None:
                                    return None
                                metadata, item = entry
                                payload = item.get_payload(decode=True)
                                if not isinstance(payload, bytes) or not 1 <= len(payload) <= MAX_ATTACHMENT:
                                    return None
                                return metadata["type"], payload
                            body, truncated = read_body(message) if message is not None else (None, False)
                        except (ValueError, IndexError, TypeError, RecursionError):
                            if attachment:
                                return None
                            body, truncated = None, False
                        result["message"] = dict(row, body=body, truncated=truncated,
                                                 attachments=[part[0] for part in parts.values()])
            except (OSError, ValueError):
                continue
        return None if attachment else result


if __name__ == "__main__":
    signal.alarm(6)
    if len(sys.argv) not in (4, 5):
        sys.exit(1)
    try:
        option = sys.argv[4] if len(sys.argv) == 5 else ""
        headers_only = option == "--index"
        attachment = "" if headers_only else option
        result = scan(sys.argv[1], sys.argv[2], int(sys.argv[3]), attachment=attachment,
                      headers_only=headers_only)
        if attachment:
            if result is None:
                sys.exit(1)
            mime, data = result
            sys.stdout.buffer.write(mime.encode("ascii") + b"\n" + data)
        else:
            if headers_only:
                sys.stdout.buffer.write(json.dumps(result, ensure_ascii=False).encode("utf-8", "replace"))
            else:
                sys.stdout.write(json.dumps(result, ensure_ascii=True))
    except Exception:
        sys.exit(1)
