{
    const panel=document.currentScript.previousElementSibling;
    const {aiLang:lang,aiBox:box,aiPage:page,aiTicket:ticket,aiId:id}=panel.dataset;
    const find=name=>panel.querySelector('[data-ai-'+name+']');
    const t=(zh,hu)=>lang==='hu'?hu:zh;
    const status=find('state'),retry=find('retry'),result=find('result');
    const working=status.textContent;
    const info={
        private:t('涉及登录凭据，已跳过在线翻译。','Belépési adatok miatt az online fordítás kimaradt.'),
        empty:t('没有可翻译的独立正文。','Nincs külön fordítható levélszöveg.'),
        limit:t('已达邮件翻译调用上限，请稍后再试。','Elérte a fordítási keretet. Próbálja később.'),
        busy:t('这封邮件正在翻译，请稍后重试。','A fordítás folyamatban van. Próbálja újra később.'),
        numbers:t('译文中的数字未通过核对，请查看原文。','A számadatok ellenőrzése sikertelen. Nézze meg az eredetit.'),
        changed:t('邮件已变化，请重新打开。','Az üzenet megváltozott. Nyissa meg újra.'),
        denied:t('请重新打开邮件或登录。','Nyissa meg újra a levelet, vagy jelentkezzen be.'),
    };
    let active;
    const load=async()=>{
        if (active || !panel.isConnected) return;
        const request=new AbortController();
        active=request;
        const timeout=setTimeout(()=>request.abort(),55000);
        const params=new URLSearchParams({view:'mailbox',account:box,folder:'inbox',mail_page:page,mail_ai:lang});
        params.set(box==='sales'?'mail_uid':'mail_ref',id);
        retry.hidden=true;
        status.textContent=working;
        try {
            const response=await fetch('/sales/?'+params,{
                method:'GET',cache:'no-store',credentials:'same-origin',redirect:'error',referrerPolicy:'no-referrer',
                headers:{'X-Harmat-Mail-AI':ticket,Accept:'application/json'},signal:request.signal
            });
            const data=await response.json();
            if (request!==active || !panel.isConnected) return;
            if (!response.ok || data.state!=='ok' || !data.translation || !data.summary) {
                if (!Object.hasOwn(info,data.state)) throw Error();
                status.textContent=info[data.state];
                retry.hidden=['private','empty','changed','denied'].includes(data.state);
                return;
            }
            status.textContent='';
            find('summary').textContent=t('摘要：','Összefoglaló: ')+data.summary;
            find('text').textContent=data.translation;
            find('meta').textContent=data.partial ?
                t('仅翻译了正文前段，请对照完整原文。','Csak a levél eleje készült el. Ellenőrizze az eredetit.') :
                data.omitted ? t('已略去部分联系信息或引文，请核对原文。','Egyes adatok vagy idézetek kimaradtak. Ellenőrizze az eredetit.') :
                t('请对照下方原文核实重要信息。','A fontos részleteket ellenőrizze az eredetiben.');
            result.hidden=false;
            if (box!=='sales' || !find('response') || data.partial || !data.draft) return;
            find('response').hidden=false;
            find('draft').textContent=data.draft;
            find('copy').onclick=async()=>{
                try {
                    await navigator.clipboard.writeText(data.draft);
                    find('copy').textContent=t('已复制','Másolva');
                } catch {
                    find('guard').textContent=t('请选中草稿后手动复制。','Jelölje ki és másolja ki a szöveget.');
                }
            };
            const form=panel.closest('.hmb-reader').querySelector('form.hmb-compose');
            if (form?.elements.mail_reply?.value===id && typeof form.hmbSuggest==='function') {
                const insert=find('insert');
                form.querySelector('.hmb-origin').append(insert);
                insert.hidden=false;
                insert.onclick=()=>{
                    if (!form.hmbSuggest(data.draft)) {
                        insert.textContent=t('已保留现有正文','A meglévő szöveg megmaradt');
                        return;
                    }
                    insert.hidden=true;
                    form.scrollIntoView({block:'nearest'});
                };
            }
        } catch {
            if (active!==request) return;
            status.textContent=t('在线翻译暂不可用，请查看原文或尝试本机翻译。','Az online fordítás nem érhető el. Az eredeti szöveg továbbra is olvasható.');
            retry.hidden=false;
        } finally {
            clearTimeout(timeout);
            if (request===active) active=null;
        }
    };
    retry.onclick=load;
    document.addEventListener('DOMContentLoaded',load,{once:true});
    window.addEventListener('pagehide',()=>{active?.abort(); active=null;});
}
