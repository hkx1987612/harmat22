// Optional intent routing. No transcript, user-entered number or report value goes into a request.
function intentTerms(words,question,baseline,previous) {
 const text=question.normalize('NFKC').toLowerCase().replace(/\s/g,'');
 const compare=/(?:比|多了|少了|变化|差多少|差别)/.test(text);
 // Keep sensitive, unsupported, round-specific and follow-up queries inside the existing local interpreter.
 if (!baseline.source && !baseline.retryIntent && !(baseline.unsupported && compare))return [];
 if (baseline.source && !compare && !/自然月|上一个月|这两个月|最近两个月/.test(text))return [];
 if (/[\da-z@]|第|前一个月|上上|下个?月|年|日|周|季度|昨天|明天|今天|本周|星期|上旬|下旬|同期|同比|预算|计划|预计|预测|利润|赚|盈利|分红|利息|汇率|税率|估值|原因|明细|逐笔|个人|密码|转账|还没付给|付款给|修改|新增|删除|执行|支付给|他|她|哪位|[一二三四五六七八九十]月|[一二三四五六七八九十两]个?月前/.test(text))return [];
 if (baseline.context?.key==='category' && baseline.context.cat!=='build')return [];
 if (previous?.key && /^(那|那么|还有|其中)|呢[?？]?$/.test(text))return [];
 const ids=[];
 for(let i=0;i<text.length;){
  let match=-1;
  for(let n=0;n<words.length;n++){
   if(words[n].length>(words[match]?.length||0) && text.startsWith(words[n],i))match=n;
  }
  if(match<0){i++;continue}
  ids.push(match);i+=words[match].length;
 }
 return ids.length>=2 && ids.length<=20 ? ids : [];
}

function answerIntent(report,question,baseline,intent) {
 const {topic,period}=intent||{};
 const query={homes:'卖了几套',cost:'经营支出',flow:'收支',wallet:'银行余额',cash:'现金余额',
              ar:'房款待收',ap:'应付',gap:'月底资金够吗',fund:'股东融资',build:'总包付了多少',check:'核对'};
 if(!Object.hasOwn(query,topic)||!['compare','current','previous','default'].includes(period))return null;
 const t=question.normalize('NFKC').replace(/\s/g,'');
 const cmp=/对比|比较|变化|差别|多了|少了|比上|比这|比本|比起|跟上.*比|最近两个月|这两个月/.test(t);
 const last=/上个?月|上个自然月|上一个月/.test(t);
 const now=/本月|这月|这个月|这个自然月|当月/.test(t);
 const unit=['欧元','福林','美元'].filter(u=>t.includes(u));
 if(unit.length>1)return null;
 const currency=unit[0]||'';
 if(period==='compare'){
  if(!(cmp||last&&now)||!(last||/最近两个月|这两个月/.test(t)))return null;
  if(currency && currency!=='福林')return null;
  return compareMonths(report,topic,t);
 }
 if(cmp||last&&now||baseline.unsupported)return null;
 if(period!==(last?'previous':now?'current':'default'))return null;
 // Never let a model reroute a recognized query to a different ledger.
 const existing=baseline.context?.key;
 if(existing && (topic==='cash'?'wallet':topic==='build'?'category':topic)!==existing)return null;
 if(baseline.source && !/自然月|上一个月/.test(t))return null;
 const prefix=period==='previous'?'上月':period==='current'?'本月':'';
 const result=reply(report,prefix+currency+query[topic]);
 return result.source?result:null;
}

function compareMonths(report,topic,t){
 const current=report.day.slice(0,7);
 const prev=new Date(Date.UTC(+current.slice(0,4),+current.slice(5)-2,1)).toISOString().slice(0,7);
 const a=report.months[current+'HUF'], b=report.months[prev+'HUF'];
 const metrics={
  homes:/回款|回笼|金额|房款/.test(t)?['net','房款净额','福林']:['sold','成交','套'],
  cost:['expenses','经营支出','福林']
 };
 if(!Object.hasOwn(metrics,topic))return null;
 const [key,label,unit]=metrics[topic];
 if(!Number.isFinite(a?.[key])||!Number.isFinite(b?.[key]))return null;
 const format=v=>v.toLocaleString('zh-CN',{maximumFractionDigits:2})+' '+unit;
 const diff=Math.round((a[key]-b[key])*100)/100;
 return {title:label+(diff===0?'与上月持平':'比上月'+(diff>0?'多 ':'少 ')+format(Math.abs(diff))),
    body:Number(current.slice(5))+' 月截至 '+Number(report.day.slice(8))+' 日：'+format(a[key])+
        '\n'+Number(prev.slice(5))+' 月全月：'+format(b[key])+
        '\n按已登记数据比较，不推算月底结果。',source:'月结与盘点',context:{key:topic,code:'HUF'}};
}
