const Quill=module.exports;
return function formatEditor(form,add) {
    const textarea=form.elements.mail_body, styles=form.elements.mail_styles;
    const mount=form.querySelector(".hmb-rich");
    const toolbar=form.querySelector(".hmb-format-row");
    const warning=form.querySelector(".hmb-format-warning");
    const tool=key=>form.querySelector("[data-hmb-"+key+"]");
    const font=toolbar.querySelector("[data-font]"), size=toolbar.querySelector("[data-size]");
    const toggle=tool("format"), colorButton=tool("color");
    const palette=toolbar.querySelector(".hmb-palette");
    const custom=palette.querySelector("input");
    const choices=[...palette.querySelectorAll("button[data-color]")];
    const decorations=["bold","italic","underline"];
    for(const [key,select] of [["font",font],["size",size]]) {
        const format=Quill.import("attributors/class/"+key);
        format.whitelist=Array.from(select.options,o=>o.value);
        Quill.register(format,true);
    }
    const quill=new Quill(mount,{
        modules:{toolbar:false,history:{userOnly:true},uploader:{handler(){}}},
        formats:["font","size","color",...decorations]
    });
    const body=quill.root;
    body.setAttribute("role","textbox");
    body.setAttribute("aria-label",textarea.getAttribute("aria-label"));
    body.setAttribute("aria-multiline","true");
    body.setAttribute("aria-required","true");
    const base="#202124";
    const setToolbar=show=>{
        toolbar.hidden=!show;
        toggle.setAttribute("aria-expanded",String(show));
        setPalette(false);
    };
    function setPalette(show){
        palette.hidden=!show;
        colorButton.setAttribute("aria-expanded",String(show));
    }
    function sync(required=false) {
        const end=quill.getLength()-1;
        const text=quill.getText(0,end);
        textarea.value=text;
        const ops=quill.getContents(0,end).ops;
        styles.value=ops.some(op=>op.attributes)?JSON.stringify(ops):"";
        const error=required && !text.trim()?"empty":text.length>textarea.maxLength?"long":
            styles.value && (ops.length>500 || new TextEncoder().encode(styles.value).length>100000)?"complex":"";
        warning.textContent=error ? warning.dataset[error] : "";
        warning.hidden=!error;
        body.setAttribute("aria-invalid",String(!!error));
        return !error;
    }
    let saved={index:0,length:0};
    function paint() {
        const current=quill.getFormat(saved.index,saved.length);
        font.value=current.font||"base";
        size.value=current.size||"16";
        const color=(typeof current.color==="string"?current.color:base).toLowerCase();
        for(const name of decorations) tool(name).setAttribute("aria-pressed",String(current[name]===true));
        colorButton.style.setProperty("--current",color);
        custom.value=color;
        choices.forEach(button=>button.setAttribute("aria-pressed",String(button.dataset.color===color)));
    }
    function focusSelection(){
        const range=quill.getSelection();
        if(range) saved={index:range.index,length:range.length};
        const index=Math.min(saved.index,quill.getLength()-1);
        const length=Math.min(saved.length,quill.getLength()-1-index);
        if (!range || range.index!==index || range.length!==length) quill.setSelection(index,length,Quill.sources.SILENT);
        quill.focus({preventScroll:true});
    }
    function apply(name,value) {
        if (!quill.isEnabled()) return;
        focusSelection();
        quill.history.cutoff();
        quill.format(name,value,Quill.sources.USER);
        quill.history.cutoff();
        setPalette(false);
        paint();
    }
    toggle.setAttribute("aria-controls",toolbar.id);
    toolbar.addEventListener("pointerdown",()=>{
        const range=quill.getSelection();
        if(range) saved={index:range.index,length:range.length};
    },true);
    colorButton.setAttribute("aria-controls",palette.id);
    toggle.addEventListener("click",()=>{
        setToolbar(toolbar.hidden);
        focusSelection();
        paint();
    });
    for(const button of [toggle,...toolbar.querySelectorAll("button")]) {
        button.addEventListener("mousedown",e=>e.preventDefault());
    }
    font.onchange=()=>apply("font",font.value==="base"?false:font.value);
    size.onchange=()=>apply("size",size.value==="16"?false:size.value);
    for(const key of decorations) tool(key).onclick=()=>apply(key,tool(key).getAttribute("aria-pressed")!=="true");
    tool("clear-format").onclick=()=>{
        focusSelection();
        if (saved.length) quill.removeFormat(saved.index,saved.length,Quill.sources.USER);
        else for(const key of ["font","size","color",...decorations]) quill.format(key,false,Quill.sources.USER);
        setPalette(false);
        paint();
    };
    colorButton.onclick=()=>setPalette(palette.hidden);
    for(const button of choices) button.onclick=()=>apply("color",button.dataset.color===base?false:button.dataset.color);
    custom.onchange=()=>apply("color",custom.value===base?false:custom.value);
    document.addEventListener("click",e=>{
        if (!palette.contains(e.target) && !colorButton.contains(e.target)) setPalette(false);
    });
    form.addEventListener("keydown",e=>{
        if(e.key==="Escape" && !palette.hidden){
            e.preventDefault();
            e.stopPropagation();
            setPalette(false);
            colorButton.focus();
        }
    },true);
    // Keep pasted content as text and route images through the normal attachment checks.
    body.addEventListener("paste",e=>{
        if(!e.clipboardData || !quill.isEnabled())return;
        e.preventDefault();
        e.stopImmediatePropagation();
        const text=e.clipboardData.getData("text/plain").replace(/\r\n?/g,"\n");
        const images=Array.from(e.clipboardData.files).filter(f=>f.type.startsWith("image/"));
        if(!text) {if(images.length)add(images);return;}
        const range=quill.getSelection(true);
        const attrs=quill.getFormat(range.index,range.length);
        for (const key of Object.keys(attrs)) if(Array.isArray(attrs[key]))delete attrs[key];
        const Delta=Quill.import("delta");
        quill.updateContents(new Delta().retain(range.index).delete(range.length).insert(text,attrs),Quill.sources.USER);
        quill.setSelection(range.index+text.length,0,Quill.sources.SILENT);
    },true);
    quill.on("editor-change",(name,range)=>{
        if(name==="text-change")sync();
        if(name==="selection-change" && range) {
            saved={index:range.index,length:range.length};
            paint();
        }
    });
    if(textarea.value)quill.setText(textarea.value,Quill.sources.SILENT);
    textarea.required=false;
    textarea.hidden=true;
    mount.hidden=false;
    toggle.hidden=false;
    setToolbar(false);
    paint();
    form.addEventListener("reset",()=>{
        quill.setText("",Quill.sources.SILENT);
        quill.history.clear();
        saved={index:0,length:0};
        setToolbar(false);
        sync();
    });
    form.hmbValidate=()=>{
        if(sync(true))return true;
        quill.focus();
        return false;
    };
    form.hmbSuggest=text=>{
        if (!quill.isEnabled() || quill.getLength()!==1 || textarea.value || !form.elements.mail_reply.value
            || form.elements.mail_reply.value==="0" || typeof text!=="string" || !text || text.length>5000) return false;
        quill.setText(text,Quill.sources.USER);
        quill.focus();
        return true;
    };
    form.addEventListener("submit",e=>{
        if(!form.hmbValidate()) {
            e.preventDefault();
            e.stopImmediatePropagation();
        }
    },true);
    return {focus:focusSelection,enable:enabled=>quill.enable(enabled)};
};
