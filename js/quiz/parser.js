/* Đọc và chuẩn hóa file đề (JSON/JS) thành danh sách câu hỏi */
import {KIND_ALIAS} from './constants.js';

function levelNumber(raw){
  var v=String(raw==null?1:raw).trim().toLowerCase();
  if(v==='1'||v==='nb'||v==='recognition'||v==='nhận biết')return 1;
  if(v==='2'||v==='vd'||v==='th'||v==='application'||v==='vận dụng'||v==='thông hiểu')return 2;
  if(v==='3'||v==='nc'||v==='advanced'||v==='nâng cao')return 3;
  return 1;
}
function normalizeBlocks(item){
  var out=[],raw=item.blocks||item.media||[];
  if(Array.isArray(raw))raw.forEach(function(b){
    if(typeof b==='string'){out.push({k:'text',v:b});return}
    if(!b||typeof b!=='object')return;
    var t=String(b.k||b.type||b.kind||'text').toLowerCase();
    var v=b.v!=null?b.v:(b.src!=null?b.src:(b.url!=null?b.url:(b.content!=null?b.content:(b.code!=null?b.code:''))));
    if(t==='img'||t==='image'||t==='picture')out.push({k:'img',v:String(v)});
    else if(t==='code'||t==='source')out.push({k:'code',v:String(v)});
    else out.push({k:'text',v:String(v)});
  });
  var imageValue=item.image!=null?item.image:(item.img!=null?item.img:item.images);
  if(imageValue!=null){(Array.isArray(imageValue)?imageValue:[imageValue]).forEach(function(im){
    var src=typeof im==='string'?im:(im&&(im.src||im.url||im.content))||'';
    if(src)out.push({k:'img',v:String(src)});
  })}
  var codeValue=item.code!=null?item.code:item.sourceCode;
  if(codeValue!=null){(Array.isArray(codeValue)?codeValue:[codeValue]).forEach(function(code){
    var content=typeof code==='string'?code:(code&&(code.content||code.code||code.v))||'';
    if(content)out.push({k:'code',v:String(content)});
  })}
  return out;
}
function questionKind(item,index){
  var raw=item.kind!=null?item.kind:(item.qtype!=null?item.qtype:null);
  if(raw==null&&typeof item.type==='string'&&KIND_ALIAS[item.type.trim().toLowerCase()])raw=item.type;
  if(raw!=null){
    var k=KIND_ALIAS[String(raw).trim().toLowerCase()];
    if(!k)throw new Error('Câu '+(index+1)+' có kind không hợp lệ: "'+raw+'". Chỉ dùng "single", "multiple" hoặc "fill".');
    return k;
  }
  return Array.isArray(item.correct)?'multi':'single';
}
function answerIndex(x){return (typeof x==='string'&&/^[A-Z]$/i.test(x.trim()))?x.trim().toUpperCase().charCodeAt(0)-65:Number(x)}
function normalizeQuestions(questions){
  if(!Array.isArray(questions)||!questions.length)throw new Error('File không có mảng câu hỏi hoặc mảng câu hỏi đang rỗng.');
  return questions.map(function(item,index){
    if(!item||typeof item!=='object')throw new Error('Câu '+(index+1)+' không phải một đối tượng hợp lệ.');
    var kind=questionKind(item,index);
    var stem=item.question!=null?item.question:(item.stem!=null?item.stem:item.text);
    var rawOpts=item.answers!=null?item.answers:(item.opts!=null?item.opts:item.options);
    var rawCorrect=item.correct!=null?item.correct:item.ans;
    var opts,ans,cs=false;
    if(typeof stem!=='string'||!stem.trim())throw new Error('Câu '+(index+1)+' thiếu trường question.');
    if(kind==='fill'){
      var list=Array.isArray(rawOpts)?rawOpts:(typeof rawOpts==='string'?[rawOpts]:[]);
      if(!list.length){var c=item.accept!=null?item.accept:(item.answer!=null?item.answer:rawCorrect);list=Array.isArray(c)?c:(c!=null?[c]:[])}
      ans=[];list.forEach(function(x){x=String(x).trim();if(x&&ans.indexOf(x)<0)ans.push(x)});
      if(!ans.length)throw new Error('Câu '+(index+1)+' (điền đáp án) cần answers là mảng có ít nhất 1 đáp án chấp nhận được.');
      opts=[];cs=item.caseSensitive===true;
    }else{
      if(!Array.isArray(rawOpts)||rawOpts.length<2)throw new Error('Câu '+(index+1)+' cần có mảng answers gồm ít nhất 2 đáp án.');
      opts=rawOpts.map(function(o){return String(o)});
      if(kind==='multi'){
        var arr=Array.isArray(rawCorrect)?rawCorrect:(rawCorrect==null?[]:[rawCorrect]);
        ans=arr.map(answerIndex);
        if(!ans.length||ans.some(function(v){return !Number.isInteger(v)||v<0||v>=opts.length})||new Set(ans).size!==ans.length)
          throw new Error('Câu '+(index+1)+' (nhiều đáp án) có correct không hợp lệ. correct phải là mảng chỉ số bắt đầu từ 0, không trùng, ví dụ [0, 2].');
        ans.sort(function(a,b){return a-b});
      }else{
        ans=rawCorrect;
        if(typeof ans==='string'&&/^[A-Z]$/i.test(ans.trim()))ans=ans.trim().toUpperCase().charCodeAt(0)-65;
        ans=Number(ans);
        if(!Number.isInteger(ans)||ans<0||ans>=opts.length)throw new Error('Câu '+(index+1)+' có correct không hợp lệ. correct phải là chỉ số đáp án bắt đầu từ 0.');
      }
    }
    var rawLevel=item.level!=null?item.level:(item.classification!=null?item.classification:(item.difficulty!=null?item.difficulty:item.type));
    var rawReason=item.reason;
    return {
      n:index+1,
      kind:kind,
      cs:cs,
      clo:item.clo||'',
      cloTitle:item.cloTitle||'',
      group:String(item.group||item.topic||item.category||'Chưa phân nhóm'),
      type:levelNumber(rawLevel),
      stem:stem,
      blocks:normalizeBlocks(item),
      opts:opts,
      ans:ans,
      reason:rawReason==null?'none':String(rawReason)
    };
  });
}
function decodeJsString(value){
  if(!value)return '';
  if(value.charAt(0)==='"'){try{return JSON.parse(value)}catch(e){}}
  return value.slice(1,-1).replace(/\\'/g,"'").replace(/\\n/g,'\n').replace(/\\\\/g,'\\');
}
export function parseQuizText(text,fileName){
  var parsed;
  try{parsed=JSON.parse(text)}catch(jsonError){
    var titleMatch=text.match(/(?:const|let|var)\s+(?:quizTitle|quizName|title|name)\s*=\s*("(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')\s*;?/i);
    var declaration=text.match(/(?:const|let|var)\s+(?:quizQuestions|questions)\s*=\s*/i);
    if(!declaration)throw new Error('Không đọc được JSON. Hãy dùng định dạng { "title": "Tên bộ đề", "questions": [...] } hoặc khai báo const quizQuestions = [...].');
    var start=declaration.index+declaration[0].length;
    while(/\s/.test(text.charAt(start)))start++;
    if(text.charAt(start)!=='[')throw new Error('Không tìm thấy mảng quizQuestions.');
    var end=text.lastIndexOf(']');
    if(end<start)throw new Error('Mảng quizQuestions chưa đóng bằng dấu ].');
    var arr;
    try{arr=JSON.parse(text.slice(start,end+1))}catch(e){throw new Error('Mảng quizQuestions chưa phải JSON hợp lệ. Hãy dùng dấu ngoặc kép cho tên trường và chuỗi, đồng thời không để dấu phẩy thừa cuối phần tử.')}
    parsed={title:titleMatch?decodeJsString(titleMatch[1]):'',questions:arr};
  }
  var title='',questions;
  if(Array.isArray(parsed)){questions=parsed}
  else if(parsed&&typeof parsed==='object'){
    title=parsed.title||parsed.name||parsed.quizTitle||parsed.quizName||parsed.examTitle||'';
    questions=parsed.questions||parsed.quizQuestions||parsed.items;
  }
  if(!title)title=(fileName||'Bộ câu hỏi trắc nghiệm').replace(/\.[^.]+$/,'');
  var normalized=normalizeQuestions(questions);
  var signature=title+'\u0000'+normalized.map(function(q){return q.stem+'\u0001'+q.opts.join('\u0001')+'\u0001'+q.ans+'\u0001'+q.type}).join('\u0002');
  return {title:String(title),questions:normalized,signature:signature};
}
