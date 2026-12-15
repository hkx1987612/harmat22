// Read-only local interpreter. Never delegate calculations to a model.
function reply(report, input, previous = {}) {
 const unit={HUF:'福林',EUR:'欧元',USD:'美元'};
 const n=(v,u='福林')=>Number.isFinite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:2})+' '+u:'未列示';
 const out=(title,body='',source='',context={})=>({title,body,source,context});
 const absent=()=>out('这版报表没有对应的汇总','请换一个月份或币种，未列示不代表金额为零。');
 const digits=['零','一','二','三','四','五','六','七','八','九','十','十一','十二'];
 const q=input.normalize('NFKC').toLowerCase().replace(/[\s，。！、？?,!]/g,'').replace(/福琳|福灵|福麟|弗林|福霖/g,'福林')
  .replace(/欧圆|欧金|歐元/g,'欧元').replace(/融資/g,'融资').replace(/兩|两/g,'二')
  .replace(/十二|十一|[一二三四五六七八九十]/g,(v,i,t)=>/[月笔輪轮期天]/.test(t[i+v.length]||' ')?String(digits.indexOf(v)):v);
 const day=report.day, current=day.slice(0,7);
 if(/(转给|帮我付|给我付|打款给|汇给|支付给|汇款给|发起|安排付款|转账给|帮.+转账|修改|改成|更改|删除|新增|录入|记一笔|入账一笔|冲销|开票给|帮.+(记账|付款|支付|入账)|核销掉|下单|导出|发邮件)/.test(q))
  return out('这里只有查询功能','未执行任何付款、记账或修改操作。可以问「月底前还要付多少？」');
 if(/(身份证|个人|工资单|银行卡号|账号是|电话|邮箱|密码|谁|哪位|哪几个|哪些人|哪家|哪套|房号|[a-z]\d[-楼]|我还差|我还要交|我还要缴|我的|我投了|我交了|我缴了|我出资|我还欠|给我个人)/i.test(q))
  return out('只能查项目汇总','不按姓名或登录账号推断个人出资。可在相应台账核对明细。');
 const cc=/欧元|欧币|欧融资|欧的|eur/.test(q)?'EUR':/美元|美金|usd/.test(q)?'USD':/福林|福币|huf/.test(q)?'HUF':null;
 const which=q.match(/第(\d{1,2})(?:笔|轮|期)/);
 const explicit=q.match(/(?:(20\d\d)(?:年|-|\/))?(\d{1,2})月/);
 const monthsBack=q.includes('上上月')||q.includes('上上个月')?2:/上个?月|前一个月/.test(q)?1:0;
 const prior=offset=>new Date(Date.UTC(+day.slice(0,4),+day.slice(5,7)-1-offset,1)).toISOString().slice(0,7);
 const monthly=!!explicit||monthsBack>0||/本月|这个?月|当月/.test(q);
 const scope=/30天|三十天/.test(q)?'next':/7天|一周内|未来一周|七天/.test(q)?'week':/月底|月末|本月内|本月还/.test(q)?'month':null;
 const month=explicit?(explicit[1]||day.slice(0,4))+'-'+explicit[2].padStart(2,'0'):prior(monthsBack);
 const titleMonth=month.slice(0,4)+'年'+Number(month.slice(5))+'月';
 const categories=[
  ['supervision','工程监理',/监理/],['escrow','监管账户服务',/监管.*(费|服务)/],
  ['salary','人工及工资税',/工资|人工费|薪资/],['food','伙食费',/伙食|餐费|饭费/],
  ['marketing','销售及推广',/广告|推广|营销/],['design','设计及检测',/设计费|检测费/],
  ['build','总包工程',/总包|工程款/],['fee','手续费',/手续费/]
 ];
 const category=categories.find(([, ,pattern])=>pattern.test(q));
 const personal=/([\u4e00-\u9fa5]总|先生|女士|他还|她还|股东名|分别是谁)/.test(q);
 if(personal)return out('请在股东融资页核对个人明细','这里可以查各轮的应缴、实缴和待缴合计。');
 if(/下个?月|明年|去年|今年|年初|季度|去年同期|下周|上周|昨天|明天|本周|今天|利润|赚了|盈利|分红|利息|汇率|税率|估值|预算|同比|环比|比较|对比|比上|比本|比这|跟上.*比|这两个月|最近两个月|多了多少|少了多少|预测|预计|哪天|原因|具体哪些|明细|逐笔|哪几笔|10天|万福林|万欧元|\d{1,2}[日号]|20\d\d-\d\d-|20\d\d年(?!\d+月)/.test(q)
    ||(q.match(/\d+月/g)||[]).length>1||/(\d+)天/.test(q)&&!(/(?:^|\D)(7|30)天/.test(q)))
  return {...out('这个问题暂时不能直接从汇总得出','可以按月份查收支与成交，或查未来 7 天、30 天和本月底前的待付。'),unsupported:true};
 let key=/融资|股东出资|待缴|实缴|认缴|还要缴|还要交|出资款|增资/.test(q)||which?'fund':
  /应收|催收|待收|未收|欠我们|房款.*(欠|没收|未到|逾期|还差|到期|还要收)|回款.*逾期/.test(q)?'ar':
  /应付|待付|未付|要付|需要付|还得付|还没付|还需付|还要支出|欠款|付款预报|需付款|要交的款/.test(q)?'ap':
  /缺口|够不够|够付|够用|钱够|调配|资金压力|月底.*(结余|还差|还剩|资金)|资金计划/.test(q)?'gap':
  /核对|异常|问题有几/.test(q)?'check':
  /余额|账上|帐上|现金|银行.*(有多少钱|多少|还剩)|主账|主帐|售房账|销售账|有多少钱|还有多少钱|手上有|可用资金/.test(q)&&!/手续费|现金流|出账|银行流/.test(q)?'wallet':
  category?'category':
  /卖|售出|已售|房子|成交|回款|房款|几套|房屋销售|销售额|收房/.test(q)?'homes':
  /收支|流出|流入|收入|进账|现金流|进出|流水/.test(q)?'flow':
  /支出|开支|花了|用掉|花费|花掉|成本|开销/.test(q)?'cost':'';
 const follow=q.length<24&&(monthly||cc||scope||/^(那|那么|还有|其中)?(累计|合计|总共|逾期|还差|总计|一共|多缴|实缴|待缴)(的)?(呢|多少|多少呢|还有多少)?$/.test(q));
 if(!key&&follow)key=previous.key||'';
 const extend=previous.key===key&&follow;
 const code=cc||(extend&&!which?previous.code:null);
 const finish=(a,b,c,extra={})=>out(a,b,c,{key,code,...extra});
 const all=/累计|合计|总共|一共|总计|历来/.test(q);
 if(scope&&!key)key='gap';
 if(scope&&!['ar','ap','gap'].includes(key))return absent();
 if(monthly&&!['category','homes','flow','cost'].includes(key)&&!(month===current&&['ar','ap','gap'].includes(key)))return absent();
 if(code&&code!=='HUF'&&['homes','ar','ap','gap','check'].includes(key))return absent();
 if(key==='wallet'){
  if(/现金/.test(q)&&code&&code!=='HUF')return absent();
  if(/售房账|销售账|主账|主帐/.test(q)&&code&&code!=='HUF')return absent();
  const c=code||'HUF';
  if(c!=='HUF')return finish(unit[c]+'银行余额 '+n(report.bank[c],unit[c]),'按原币列示，没有折算成福林。','银行与现金');
  if(/现金/.test(q)&&!/银行/.test(q))return finish('现金账面净额 '+n(report.cash),'福林现金账户相加，已包含负余额。不是实物盘点数。','银行与现金');
  return finish('福林银行余额 '+n(report.bank.HUF),'主账户 '+n(report.main)+'，售房账户 '+n(report.sales)+'。\n现金账面净额另计 '+n(report.cash)+'。'+(cc?'':'\n外币银行余额：'+n(report.bank.EUR,'欧元')+'，'+n(report.bank.USD,'美元')+'。'),'银行与现金');
 }
 if(key==='fund'){
  const round=which?Number(which[1]):extend&&!all?previous.round:null;
  const list=Object.keys(report.fund).filter(c=>(!code||c===code)&&(!round||report.fund[c].series[round]));
  if(!list.length||which&&round===0)return absent();
  const title=round?'第 '+round+' 笔融资':'股东融资累计';
  return finish(title,list.map(c=>{
   const f=round?report.fund[c].series[round]:report.fund[c],u=unit[c];
   return u+'待缴 '+n(f.left,u)+'（'+f.outstanding+' 人）。应缴 '+n(f.due,u)+'，实缴 '+n(f.paid,u)+'。'+(f.extra>0?'多缴 '+n(f.extra,u)+' 单列，不抵扣待缴。':'');
  }).join('\n'),'股东融资',{round});
 }
 const period=scope||'month', f=report.period[period];
 if(['ar','ap','gap'].includes(key)&&!f)return absent();
 if(key==='ar'){
  const r=report.ar;
  return finish('房款待收 '+n(r.total),'涉及 '+r.units+' 套、'+r.count+' 单。其中逾期 '+n(f.late)+'。\n从报表日到 '+f.end+' 另有 '+n(f.incoming)+' 到期，已含在待收总额内。','房款催收');
 }
 if(key==='ap'||key==='gap'){
  const r=report.ap;
  const horizon='到 '+f.end+' 待付 '+n(f.pay);
  const liquidity='主账户缺口 '+n(f.deficit)+'；两个福林银行账户扣款后合计结余 '+n(f.remaining)+'。未计现金或未来回款。';
  return finish(key==='gap'||scope||monthly?horizon:'登记待付 '+n(r.total),
   [key==='gap'||scope||monthly?'全部待付 '+n(r.total):horizon,'共 '+r.count+' 笔登记待付，其中已逾期 '+n(r.late)+'。',liquidity].join('\n'),'应付核销 · 资金试算');
 }
 if(key==='check')return finish('需核对 '+report.issues+' 项','这是全账检查结果，不是新增应付款。详情见「核对中心」。','核对中心');
 const currency=code||'HUF',u=unit[currency],m=report.months[month+currency];
 if(key==='homes'){
  if(monthly&&!m)return absent();
  const total='累计成交 '+report.houses.sold+' 套，净回款含定金 '+n(report.houses.net)+'。';
  const sales=m?titleMonth+'成交 '+m.sold+' 套，房款净额 '+n(m.net)+'。':'';
  return finish(monthly?sales:total,(monthly?'':sales+'\n')+'按首笔房款实际到账日计套数，只收定金不算成交。','房屋销售 · 月结与盘点');
 }
 if(key==='flow'){
  if(!m||all&&!monthly)return absent();
  return finish(titleMonth+' '+u+'收支','流入 '+n(m.in,u)+'，流出 '+n(m.out,u)+'。其中手续费 '+n(m.fees,u)+'。\n流入、流出包括内部转账；经营支出 '+n(m.expenses,u)+'。','月结与盘点');
 }
 if(key==='cost'){
  if(!monthly&&currency!=='HUF'||monthly&&!m)return absent();
  const total='项目累计已登记 '+n(report.cost);
  const spending=m?titleMonth+'经营支出 '+n(m.expenses,u):'';
  return finish(monthly?spending:total,(monthly||!m?'':spending+'。\n')+'含手续费，不含内转、融资和退房本金。','项目预算 · 月结与盘点');
 }
 if(key==='category'){
  const cat=category||categories.find(r=>r[0]===previous.cat);
  if(!cat)return absent();
  const [id,label]=cat;
  if(id==='fee'&&(monthly||currency!=='HUF')){
   if(!m||!monthly)return absent();
   return finish(titleMonth+'手续费 '+n(m.fees,u),'已计入流出。','月结与盘点',{cat:id});
  }
  const numbers=report.categories[id];
  if(!numbers||currency!=='HUF'||monthly&&month!==current)return absent();
  const extra=id==='salary'?'人工和工资税合并列示。':id==='marketing'?'包含推广等费用，不是单独的广告费。':id==='build'?'不含监理和监管账户服务费。':'';
  return finish(label+'累计已付 '+n(numbers.all),titleMonth+'已付 '+n(numbers.current)+'。'+extra,'项目预算',{cat:id});
 }
 return {...out('换个问法试试','可以问「银行还有多少钱」「11 月卖了几套」「第六笔欧元融资还差多少」或「月底资金够吗」。'),retryIntent:true};
}
