import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from './config.js';

const subjects=['Língua Portuguesa','Matemática Financeira e Estatística','Noções de Direito e Legislação Aplicada','Legislação e Ética Profissional','Teoria da Contabilidade','Contabilidade Geral e Normas Brasileiras de Contabilidade','Contabilidade de Custos','Contabilidade Gerencial','Contabilidade Aplicada ao Setor Público','Controladoria','Auditoria Contábil','Perícia Contábil'];
const titles={home:'Bom estudo! 👋',subjects:'Disciplinas',quiz:'Banco de questões',bank:'Gerenciar questões',performance:'Seu desempenho'};
const defaultStats={total:0,correct:0,wrong:0,bySubject:{},attempts:[]};
let stats=loadLocal(), supabase=null, session=null, syncEnabled=false, saveTimer=null;
const $=id=>document.getElementById(id);
function loadLocal(){try{return {...defaultStats,...JSON.parse(localStorage.getItem('kcrc_stats')||'{}')}}catch{return structuredClone(defaultStats)}}
function localSave(){localStorage.setItem('kcrc_stats',JSON.stringify(stats));}
function configured(){return SUPABASE_URL.startsWith('https://')&&SUPABASE_ANON_KEY.length>20&&!SUPABASE_URL.includes('SEU-PROJETO')&&!SUPABASE_ANON_KEY.includes('SUA-CHAVE')}
function setSync(text,online=false){$('syncText').textContent=text;$('syncDot').classList.toggle('online',online)}
function showPage(p){document.querySelectorAll('.page').forEach(x=>x.classList.toggle('active',x.id===p));document.querySelectorAll('.nav button').forEach(x=>x.classList.toggle('active',x.dataset.page===p));$('pageTitle').textContent=titles[p];if(p==='performance'||p==='home')renderStats();if(p==='bank')loadQuestionList();if(p==='quiz')loadQuizQuestions()}
window.showPage=showPage;
document.querySelectorAll('.nav button').forEach(b=>b.onclick=()=>showPage(b.dataset.page));
function renderSubjects(){$('subjectGrid').innerHTML=subjects.map((s,i)=>`<div class="subject" data-subject="${i}"><span class="tag">Disciplina ${String(i+1).padStart(2,'0')}</span><strong>${s}</strong><small>Estudar conteúdo e resolver questões →</small></div>`).join('');document.querySelectorAll('.subject').forEach(el=>el.onclick=()=>{quizFilterSubject=subjects[Number(el.dataset.subject)]||'';showPage('quiz')})}
function renderStats(){const rate=stats.total?Math.round(stats.correct/stats.total*100)+'%':'—';['totalStat','perfTotal'].forEach(id=>$(id).textContent=stats.total);$('rateStat').textContent=rate;$('perfRate').textContent=rate;$('perfCorrect').textContent=stats.correct;$('perfWrong').textContent=stats.wrong;const entries=Object.entries(stats.bySubject||{});$('history').innerHTML=entries.length?'<table class="table"><thead><tr><th>Disciplina</th><th>Acertos</th><th>Respostas</th><th>Aproveitamento</th></tr></thead><tbody>'+entries.map(([s,v])=>`<tr><td>${s}</td><td>${v.correct}</td><td>${v.total}</td><td>${Math.round(v.correct/v.total*100)}%</td></tr>`).join('')+'</tbody></table>':'<div class="empty">Responda às questões para gerar seu histórico.</div>';$('homeProgress').innerHTML=`<p class="muted" style="font-size:13px">${stats.total?`Você já respondeu ${stats.total} questão(ões). Continue praticando.`:'Seu progresso aparecerá aqui após as primeiras respostas.'}</p><div class="bar"><span style="width:${stats.total?Math.round(stats.correct/stats.total*100):0}%"></span></div>`}
function persist(){localSave();renderStats();if(syncEnabled){clearTimeout(saveTimer);saveTimer=setTimeout(pushCloud,500)}}
async function pushCloud(){if(!session||!supabase)return;const {error}=await supabase.from('kcrc_user_data').upsert({user_id:session.user.id,progress:stats,updated_at:new Date().toISOString()},{onConflict:'user_id'});if(error){setSync('Erro ao sincronizar',false);console.error(error)}else setSync('Sincronizado na nuvem',true)}
async function pullCloud(){if(!session||!supabase)return;const {data,error}=await supabase.from('kcrc_user_data').select('progress').eq('user_id',session.user.id).maybeSingle();if(error){setSync('Falha na sincronização',false);console.error(error);return}if(data?.progress){stats={...defaultStats,...data.progress};localSave();renderStats()}else await pushCloud();setSync('Sincronizado na nuvem',true)}
function openAuth(){$('authWrap').classList.add('show');$('authMsg').textContent=configured()?'':'Configure primeiro o arquivo config.js com os dados do seu projeto Supabase.'}
$('accountBtn').onclick=()=>session?signOut():openAuth();$('closeAuthBtn').onclick=()=>$('authWrap').classList.remove('show');
async function signIn(signUp){if(!supabase){$('authMsg').textContent='A conexão com o Supabase ainda não foi configurada.';return}const email=$('email').value.trim(),password=$('password').value;if(!email||password.length<6){$('authMsg').textContent='Informe um e-mail válido e uma senha com pelo menos 6 caracteres.';return}$('authMsg').textContent='Aguarde…';const result=signUp?await supabase.auth.signUp({email,password}):await supabase.auth.signInWithPassword({email,password});if(result.error){$('authMsg').textContent=result.error.message;return}if(signUp&&!result.data.session){$('authMsg').textContent='Conta criada. Confirme o e-mail enviado pelo Supabase e depois entre.';return}session=result.data.session;$('authWrap').classList.remove('show');await pullCloud();updateAccount();await loadQuizQuestions()}
$('signInBtn').onclick=()=>signIn(false);$('signUpBtn').onclick=()=>signIn(true);
async function signOut(){if(supabase)await supabase.auth.signOut();session=null;syncEnabled=false;updateAccount();setSync('Somente neste dispositivo',false);$('quizQuestionArea').hidden=true;$('quizStatus').textContent='Entre na sua conta do KCRC para carregar seu banco de questões.';$('questionCount').textContent='—'}
function updateAccount(){$('accountBtn').textContent=session?'Sair':'Entrar';if(session)setSync('Sincronização ativa',true)}
// ===== Resolução dinâmica do banco de questões =====
let quizQuestions = [];
let quizIndex = 0;
let quizCurrent = null;
let quizFilterSubject = '';
let quizFilterExam = '';
let quizLoading = false;
function fillQuizFilters(){
  const subjectSelect=$('quizSubject'), examSelect=$('quizExam');
  if(subjectSelect) subjectSelect.innerHTML='<option value="">Todas as disciplinas</option>'+subjects.map(s=>'<option value="'+htmlSafe(s)+'">'+htmlSafe(s)+'</option>').join('');
  if(examSelect){
    const exams=[...new Set(quizQuestions.map(q=>q.source_name).filter(Boolean))].sort();
    examSelect.innerHTML='<option value="">Todas as provas</option>'+exams.map(x=>'<option value="'+htmlSafe(x)+'">'+htmlSafe(x)+'</option>').join('');
    examSelect.value=quizFilterExam;
  }
  if(subjectSelect)subjectSelect.value=quizFilterSubject;
}
function answeredQuestionIds(){
  return new Set((stats.attempts||[]).map(a=>a.question_id).filter(Boolean));
}
function filteredQuizQuestions(){
  const answered=answeredQuestionIds();
  return quizQuestions.filter(q=>
    (!quizFilterSubject||q.subject===quizFilterSubject)&&
    (!quizFilterExam||q.source_name===quizFilterExam)&&
    ($('quizMode').value==='all'||!answered.has(q.id))
  );
}
async function loadQuizQuestions(){
  const status=$('quizStatus');
  if(!supabase||!session){status.textContent='Entre na sua conta do KCRC para carregar seu banco de questões.';$('quizQuestionArea').hidden=true;$('questionCount').textContent='—';return}
  if(quizLoading)return;
  quizLoading=true;status.textContent='Carregando questões do banco…';
  try{
    const {data,error}=await supabase.from('kcrc_questions').select('id,subject,question_text,options,correct_answer,explanation,source_name,exam_year,created_at').order('created_at',{ascending:true});
    if(error)throw error;
    quizQuestions=data||[];
    fillQuizFilters();
    quizIndex=0;
    renderQuizQuestion();
  }catch(err){status.textContent='Não foi possível carregar as questões: '+err.message;$('quizQuestionArea').hidden=true}
  finally{quizLoading=false}
}
function renderQuizQuestion(){
  const list=filteredQuizQuestions();
  const totalFiltered=quizQuestions.filter(q=>(!quizFilterSubject||q.subject===quizFilterSubject)&&(!quizFilterExam||q.source_name===quizFilterExam)).length;
  $('questionCount').textContent=$('quizMode').value==='all'
    ? list.length+' questão(ões) para revisão'
    : list.length+' pendente(s) de '+totalFiltered;
  if(!list.length){
    $('quizQuestionArea').hidden=true;
    const hasMatches=totalFiltered>0;
    $('quizStatus').textContent=!quizQuestions.length
      ? 'Seu banco ainda não possui questões cadastradas.'
      : !hasMatches
        ? 'Não há questões para os filtros selecionados.'
        : 'Parabéns! Você já respondeu todas as questões deste filtro. Se quiser praticar novamente, selecione “Revisar todas”.';
    return;
  }
  if(quizIndex>=list.length)quizIndex=0;
  quizCurrent=list[quizIndex];
  $('quizStatus').textContent='';
  $('quizQuestionArea').hidden=false;
  $('quizQuestionMeta').textContent=[quizCurrent.subject,quizCurrent.source_name,quizCurrent.exam_year].filter(Boolean).join(' · ')+' · Questão '+(quizIndex+1)+' de '+list.length;
  $('quizQuestionText').textContent=quizCurrent.question_text;
  const opts=quizCurrent.options||{};
  $('quizOptions').innerHTML=['A','B','C','D','E'].filter(k=>opts[k]).map(k=>'<label class="option"><input type="radio" name="quizAnswer" value="'+k+'"> '+k+') '+htmlSafe(opts[k])+'</label>').join('');
  $('quizFeedback').style.display='none';
  $('quizFeedback').textContent='';
  $('quizSubmitBtn').disabled=false;
  $('nextQuestionBtn').hidden=true;
  $('skipQuestionBtn').hidden=false;
}
$('quizAnswerForm').addEventListener('submit',e=>{
  e.preventDefault();
  if(!quizCurrent)return;
  const chosen=document.querySelector('input[name="quizAnswer"]:checked');
  const fb=$('quizFeedback');
  if(!chosen){fb.style.display='block';fb.className='feedback bad';fb.textContent='Selecione uma alternativa antes de confirmar.';return}
  const ok=chosen.value===quizCurrent.correct_answer;
  stats.total++;stats[ok?'correct':'wrong']++;
  const key=quizCurrent.subject||'Sem disciplina';
  stats.bySubject[key]??={total:0,correct:0};stats.bySubject[key].total++;
  if(ok)stats.bySubject[key].correct++;
  stats.attempts??=[];stats.attempts.push({question_id:quizCurrent.id,subject:key,correct:ok,answered_at:new Date().toISOString()});
  persist();
  fb.style.display='block';fb.className='feedback '+(ok?'good':'bad');
  fb.textContent=ok?'Resposta correta!':('Resposta incorreta. A alternativa correta é '+quizCurrent.correct_answer+'.')+(quizCurrent.explanation?' '+quizCurrent.explanation:'');
  document.querySelectorAll('input[name="quizAnswer"]').forEach(x=>x.disabled=true);
  $('quizSubmitBtn').disabled=true;$('nextQuestionBtn').hidden=false;
});
$('nextQuestionBtn').onclick=()=>{
  const list=filteredQuizQuestions();
  if($('quizMode').value==='all'&&list.length)quizIndex=(quizIndex+1)%list.length;
  else quizIndex=0;
  renderQuizQuestion();
};
$('skipQuestionBtn').onclick=()=>{
  const list=filteredQuizQuestions();
  if(list.length<=1){$('quizStatus').textContent='Não há outra questão pendente neste filtro.';return}
  quizIndex=(quizIndex+1)%list.length;
  renderQuizQuestion();
};
$('quizSubject').onchange=()=>{quizFilterSubject=$('quizSubject').value;quizIndex=0;renderQuizQuestion()};
$('quizExam').onchange=()=>{quizFilterExam=$('quizExam').value;quizIndex=0;renderQuizQuestion()};
$('quizMode').onchange=()=>{quizIndex=0;renderQuizQuestion()};
$('date').textContent=new Intl.DateTimeFormat('pt-BR',{month:'long',year:'numeric'}).format(new Date());renderSubjects();renderStats();
if('serviceWorker'in navigator)window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(console.warn));
if(configured()){supabase=createClient(SUPABASE_URL,SUPABASE_ANON_KEY);supabase.auth.getSession().then(async({data})=>{session=data.session;if(session){syncEnabled=true;await pullCloud();if($('quiz'))loadQuizQuestions()}updateAccount()});supabase.auth.onAuthStateChange((_event,newSession)=>{session=newSession;syncEnabled=!!newSession;updateAccount();if(newSession)loadQuizQuestions()});setSync('Nuvem configurada',false)}else setSync('Aguardando configuração da nuvem',false);


// ===== KCRC QUESTION BANK: manual entry and PDF import =====
let editingQuestionId = null;
let pdfDraftQuestions = [];
const questionSubjects = subjects;
function htmlSafe(value=''){return String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));}
function fillSubjectSelects(){
  ['qSubject','pdfSubject'].forEach(id=>{const el=$(id);if(el)el.innerHTML=questionSubjects.map(s=>'<option value="'+htmlSafe(s)+'">'+htmlSafe(s)+'</option>').join('')});
}
function questionOptionsFromForm(){
  const out={};['A','B','C','D','E'].forEach(k=>{const v=$('q'+k).value.trim();if(v)out[k]=v});return out;
}
function resetQuestionForm(){
  editingQuestionId=null;$('manualQuestionForm').reset();$('saveManualBtn').textContent='Salvar questão';$('cancelEditBtn').hidden=true;
}
function readManualQuestion(){
  const options=questionOptionsFromForm();
  return {subject:$('qSubject').value,question_text:$('qText').value.trim(),options,correct_answer:$('qCorrect').value,explanation:$('qExplanation').value.trim(),source_name:$('qSource').value.trim(),exam_year:$('qYear').value?Number($('qYear').value):null,source_type:'manual'};
}
function validateQuestion(q){
  const keys=Object.keys(q.options||{});
  if(!q.subject||!q.question_text||keys.length<4||!q.correct_answer||!q.options[q.correct_answer])return 'Preencha disciplina, enunciado, pelo menos quatro alternativas e um gabarito que exista nas alternativas.';
  return '';
}
async function saveQuestion(q,id=null){
  if(!supabase||!session)throw new Error('Entre na sua conta do KCRC para salvar questões na nuvem.');
  const payload={...q,user_id:session.user.id};
  const result=id
    ? await supabase.from('kcrc_questions').update(payload).eq('id',id).select().single()
    : await supabase.from('kcrc_questions').insert(payload).select().single();
  if(result.error)throw result.error;
  return result.data;
}
$('manualQuestionForm').addEventListener('submit',async e=>{
  e.preventDefault();const q=readManualQuestion(),problem=validateQuestion(q);
  if(problem){$('manualStatus').textContent=problem;return}
  $('saveManualBtn').disabled=true;$('manualStatus').textContent='Salvando…';
  try{await saveQuestion(q,editingQuestionId);$('manualStatus').textContent=editingQuestionId?'Questão atualizada.':'Questão cadastrada.';resetQuestionForm();await loadQuestionList()}
  catch(err){$('manualStatus').textContent='Não foi possível salvar: '+err.message}
  finally{$('saveManualBtn').disabled=false}
});
$('cancelEditBtn').onclick=()=>{resetQuestionForm();$('manualStatus').textContent='Edição cancelada.'};
async function loadQuestionList(){
  const target=$('questionList');if(!session||!supabase){target.textContent='Entre na sua conta para carregar suas questões.';return}
  target.textContent='Carregando questões…';
  const {data,error}=await supabase.from('kcrc_questions').select('*').order('created_at',{ascending:false});
  if(error){target.textContent='Erro ao carregar: '+error.message;return}
  if(!data?.length){target.textContent='Ainda não há questões cadastradas. Use o formulário ou importe um PDF.';return}
  target.innerHTML=data.map(q=>'<article class="question-item"><h3>'+htmlSafe(q.subject)+' — '+htmlSafe(q.source_name||'Sem identificação de prova')+'</h3><p>'+htmlSafe(q.question_text)+'</p><div class="hint">Gabarito: '+htmlSafe(q.correct_answer)+' · '+htmlSafe(q.exam_year||'Ano não informado')+'</div>'+(q.user_id===session.user.id?'<div style="display:flex;gap:8px;margin-top:10px"><button class="btn secondary" data-edit-q="'+q.id+'">Editar</button><button class="btn ghost" data-delete-q="'+q.id+'">Excluir</button></div>':'<div class="hint">Questão compartilhada · somente leitura</div>')+'</article>').join('');
  target.querySelectorAll('[data-edit-q]').forEach(btn=>btn.onclick=()=>editQuestion(data.find(q=>q.id===btn.dataset.editQ)));
  target.querySelectorAll('[data-delete-q]').forEach(btn=>btn.onclick=()=>deleteQuestion(btn.dataset.deleteQ));
}
function editQuestion(q){
  if(!q)return;editingQuestionId=q.id;$('qSubject').value=q.subject;$('qText').value=q.question_text;
  ['A','B','C','D','E'].forEach(k=>{$('q'+k).value=q.options?.[k]||''});
  $('qCorrect').value=q.correct_answer;$('qExplanation').value=q.explanation||'';$('qSource').value=q.source_name||'';$('qYear').value=q.exam_year||'';
  $('saveManualBtn').textContent='Salvar alterações';$('cancelEditBtn').hidden=false;$('manualStatus').textContent='Editando questão selecionada.';showPage('bank');window.scrollTo({top:0,behavior:'smooth'});
}
async function deleteQuestion(id){
  if(!confirm('Deseja excluir esta questão?'))return;
  const {error}=await supabase.from('kcrc_questions').delete().eq('id',id);
  if(error){alert('Não foi possível excluir: '+error.message);return}await loadQuestionList();
}
$('reloadQuestionsBtn').onclick=loadQuestionList;

$('importJsonBtn').onclick=async()=>{
  const file=$('jsonBankFile').files[0];
  if(!file){$('jsonImportStatus').textContent='Selecione o arquivo JSON de questões.';return}
  if(!session||!supabase){$('jsonImportStatus').textContent='Entre na sua conta KCRC antes de importar.';return}
  $('importJsonBtn').disabled=true;$('jsonImportStatus').textContent='Lendo e validando o arquivo…';
  try{
    const parsed=JSON.parse(await file.text());
    if(!Array.isArray(parsed)||!parsed.length)throw new Error('O arquivo não contém uma lista válida de questões.');
    const ready=parsed.map(q=>({
      subject:q.subject,question_text:q.question_text,options:q.options,
      correct_answer:q.correct_answer,explanation:q.explanation||'',
      source_name:q.source_name,exam_year:q.exam_year,source_type:'manual'
    }));
    for(let i=0;i<ready.length;i++){
      const problem=validateQuestion(ready[i]);
      if(problem)throw new Error('Questão KCRC #'+(parsed[i].sequence_number||i+1)+': '+problem);
    }
    $('jsonImportStatus').textContent='Verificando questões já cadastradas…';
    const {data:existing,error:lookupError}=await supabase.from('kcrc_questions').select('source_name');
    if(lookupError)throw lookupError;
    const known=new Set((existing||[]).map(q=>q.source_name));
    const fresh=ready.filter(q=>!known.has(q.source_name));
    if(!fresh.length){$('jsonImportStatus').textContent='Nenhuma questão nova: este banco já foi importado anteriormente.';return}
    let inserted=0;
    for(let i=0;i<fresh.length;i+=25){
      const batch=fresh.slice(i,i+25).map(q=>({...q,user_id:session.user.id}));
      const {error}=await supabase.from('kcrc_questions').insert(batch);
      if(error)throw new Error('Foram importadas '+inserted+' questões antes de uma falha: '+error.message+' Você pode executar a importação novamente; as já cadastradas serão ignoradas.');
      inserted+=batch.length;
      $('jsonImportStatus').textContent='Importando… '+inserted+' de '+fresh.length;
    }
    $('jsonImportStatus').textContent='Importação concluída: '+inserted+' questões adicionadas. As questões já cadastradas foram ignoradas.';
    await loadQuestionList();
  }catch(err){$('jsonImportStatus').textContent='Não foi possível importar: '+err.message}
  finally{$('importJsonBtn').disabled=false}
};

const originalShowPage=showPage;
document.querySelectorAll('.nav button').forEach(b=>{if(b.dataset.page==='bank')b.addEventListener('click',loadQuestionList)});
$('accountBtn').addEventListener('click',()=>{if(session)loadQuestionList()});
async function extractPdfText(file){
  const pdfjs=await import('https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc='https://cdnjs.cloudflare.com/ajax/libs/pdf.js/4.10.38/pdf.worker.min.mjs';
  const bytes=await file.arrayBuffer(),pdf=await pdfjs.getDocument({data:bytes}).promise;let pages=[];
  for(let n=1;n<=pdf.numPages;n++){const page=await pdf.getPage(n),content=await page.getTextContent();const rows=new Map();
    content.items.forEach(item=>{if(!item.str?.trim())return;const y=Math.round(item.transform?.[5]||0);const key=String(y);rows.set(key,(rows.get(key)||'')+item.str+' ')});
    pages.push([...rows.entries()].sort((a,b)=>Number(b[0])-Number(a[0])).map(x=>x[1].trim()).join('\n'));
  }
  return pages.join('\n');
}
function parseExamQuestions(textContent,subject,year,source){
  const lines=textContent.replace(/\r/g,'\n').split('\n').map(x=>x.replace(/\s+/g,' ').trim()).filter(Boolean);
  const starts=[];
  const inlineStart=/^(?:QUEST[AÃ]O\s*)?(\d{1,2})[.)\-:]\s+(.+)/i;
  lines.forEach((line,i)=>{
    const inline=line.match(inlineStart);
    if(inline){starts.push({index:i,first:inline[2]});return}
    if(/^\d{1,2}$/.test(line)){
      const n=Number(line),next=lines[i+1]||'';
      if(n>=1&&n<=50&&next.length>12&&!/^EXAME DE SUFICIÊNCIA/i.test(next))starts.push({index:i,first:next});
    }
  });
  const unique=starts.filter((x,i)=>i===0||x.index!==starts[i-1].index);
  const drafts=[];
  unique.forEach((entry,index)=>{
    const chunk=lines.slice(entry.index+1,unique[index+1]?.index??lines.length);
    let stem=[entry.first],opts={},current=null;
    const optStart=/^(?:\(([A-E])\)|([A-E])[).:]|([A-E])\s*[-–])\s*(.*)$/i;
    chunk.forEach(line=>{
      const m=line.match(optStart);
      if(m){current=(m[1]||m[2]||m[3]).toUpperCase();opts[current]=m[4]||''}
      else if(current){opts[current]+=' '+line}
      else if(line!==entry.first){stem.push(line)}
    });
    const q={subject,question_text:stem.join(' ').trim(),options:opts,correct_answer:'',explanation:'',source_name:source,exam_year:year?Number(year):null,source_type:'pdf'};
    if(Object.keys(opts).length>=4&&q.question_text.length>15)drafts.push(q);
  });
  return drafts;
}
function renderPdfDraft(){
  const wrap=$('pdfPreview');
  if(!pdfDraftQuestions.length){wrap.innerHTML='<p class="statusmsg">Não foi possível identificar questões com segurança. O PDF pode ser digitalizado ou ter uma formatação diferente. Você pode cadastrar as questões manualmente.</p>';$('savePdfQuestionsBtn').hidden=true;return}
  wrap.innerHTML='<h3>'+pdfDraftQuestions.length+' questão(ões) identificada(s). Revise os campos antes de salvar.</h3>'+pdfDraftQuestions.map((q,i)=>'<div class="preview-item" data-preview="'+i+'"><b>Questão '+(i+1)+'</b><label class="formfield"><span>Enunciado</span><textarea data-stem>'+htmlSafe(q.question_text)+'</textarea></label><div class="mini">'+['A','B','C','D','E'].filter(k=>q.options[k]!==undefined).map(k=>'<label class="formfield"><span>Alternativa '+k+'</span><textarea data-opt="'+k+'">'+htmlSafe(q.options[k])+'</textarea></label>').join('')+'</div><label class="formfield"><span>Gabarito (preencha após conferir a prova)</span><select data-key><option value="">Não informado</option>'+['A','B','C','D','E'].map(k=>'<option>'+k+'</option>').join('')+'</select></label><label class="formfield"><span>Comentário / resolução (opcional)</span><textarea data-explanation></textarea></label></div>').join('');
  $('savePdfQuestionsBtn').hidden=false;
}
$('readPdfBtn').onclick=async()=>{
  const file=$('pdfFile').files[0];if(!file){$('pdfStatus').textContent='Selecione um arquivo PDF primeiro.';return}
  if(file.type!=='application/pdf'&&!file.name.toLowerCase().endsWith('.pdf')){$('pdfStatus').textContent='Selecione um arquivo PDF válido.';return}
  $('readPdfBtn').disabled=true;$('pdfStatus').textContent='Lendo o PDF. Aguarde…';$('pdfPreview').innerHTML='';$('savePdfQuestionsBtn').hidden=true;
  try{const extracted=await extractPdfText(file);pdfDraftQuestions=parseExamQuestions(extracted,$('pdfSubject').value,$('pdfYear').value,file.name);$('pdfStatus').textContent=extracted.trim()?'Texto extraído. Confira cuidadosamente a prévia e preencha os gabaritos.':'Não foi encontrado texto selecionável no PDF. Pode ser necessário OCR.';renderPdfDraft()}
  catch(err){$('pdfStatus').textContent='Falha ao ler PDF: '+err.message+' Você ainda pode cadastrar as questões manualmente.'}
  finally{$('readPdfBtn').disabled=false}
};
$('savePdfQuestionsBtn').onclick=async()=>{
  const cards=[...$('pdfPreview').querySelectorAll('[data-preview]')];const ready=[];
  for(const card of cards){const i=Number(card.dataset.preview),q={...pdfDraftQuestions[i],question_text:card.querySelector('[data-stem]').value.trim(),correct_answer:card.querySelector('[data-key]').value,explanation:card.querySelector('[data-explanation]').value.trim(),options:{}};card.querySelectorAll('[data-opt]').forEach(el=>q.options[el.dataset.opt]=el.value.trim());const problem=validateQuestion(q);if(problem){$('pdfStatus').textContent='Revise a questão '+(i+1)+': '+problem;return}ready.push(q)}
  if(!ready.length)return;
  $('savePdfQuestionsBtn').disabled=true;$('pdfStatus').textContent='Salvando questões…';
  try{for(const q of ready)await saveQuestion(q);$('pdfStatus').textContent=ready.length+' questão(ões) salvas. Confira a lista abaixo.';pdfDraftQuestions=[];$('pdfPreview').innerHTML='';$('savePdfQuestionsBtn').hidden=true;await loadQuestionList()}
  catch(err){$('pdfStatus').textContent='Erro ao salvar: '+err.message}
  finally{$('savePdfQuestionsBtn').disabled=false}
};

// ===== Importação do banco Word (JSON) =====
$('importWordBtn').onclick=async()=>{
  if(!supabase||!session){$('wordImportStatus').textContent='Entre na sua conta antes de importar.';return}
  const btn=$('importWordBtn');btn.disabled=true;$('wordImportStatus').textContent='Lendo o arquivo de questões…';
  try{
    const response=await fetch('./KCRC_importacao_questoes_194.json',{cache:'no-store'});
    if(!response.ok)throw new Error('Não consegui abrir o arquivo JSON publicado junto ao KCRC.');
    const raw=await response.json();
    if(!Array.isArray(raw)||raw.length!==194)throw new Error('O arquivo precisa conter exatamente 194 questões.');
    const {data:existing,error:readError}=await supabase.from('kcrc_questions').select('source_name');
    if(readError)throw readError;
    const identity=name=>{
      const match=String(name||'').match(/^Exame CFC\s+(20\d{2}\/[12])\s+—\s+Questão original\s+(\d+)/i);
      return match?match[1]+'|'+match[2]:null;
    };
    const known=new Set((existing||[]).map(x=>identity(x.source_name)).filter(Boolean));
    const seen=new Set();
    const clean=[];
    for(const [index,q] of raw.entries()){
      const id=identity(q.source_name);
      const options={};
      for(const key of ['A','B','C','D','E']){
        const value=String(q.options?.[key]||'').trim();
        if(value)options[key]=value;
      }
      if(!q.subject||!String(q.question_text||'').trim()||Object.keys(options).length<4||!options[q.correct_answer]||!id)
        throw new Error('Registro '+(index+1)+' inválido: confira disciplina, enunciado, alternativas, gabarito e identificação da prova.');
      if(seen.has(id))throw new Error('O arquivo contém questão duplicada: '+id+'.');
      seen.add(id);
      if(!known.has(id))clean.push({
        user_id:session.user.id,
        subject:String(q.subject),
        question_text:String(q.question_text).trim(),
        options,
        correct_answer:String(q.correct_answer),
        explanation:String(q.explanation||''),
        source_name:String(q.source_name),
        exam_year:q.exam_year?Number(q.exam_year):null,
        source_type:['manual','pdf'].includes(q.source_type)?q.source_type:'manual'
      });
    }
    const skipped=raw.length-clean.length;
    if(!clean.length){$('wordImportStatus').textContent='Nenhuma questão nova encontrada. As 194 questões já estão cadastradas.';return}
    let saved=0;
    for(let start=0;start<clean.length;start+=30){
      const batch=clean.slice(start,start+30);
      const {error}=await supabase.from('kcrc_questions').insert(batch);
      if(error)throw new Error('Foram salvas '+saved+' questão(ões) antes da falha: '+error.message);
      saved+=batch.length;
      $('wordImportStatus').textContent='Importando… '+saved+' de '+clean.length+' novas questões. Duplicatas ignoradas: '+skipped+'.';
    }
    $('wordImportStatus').textContent='Importação concluída: '+saved+' questão(ões) adicionadas; '+skipped+' já estavam cadastradas e foram ignoradas.';
    await loadQuestionList();
  }catch(err){$('wordImportStatus').textContent='Não foi possível concluir a importação: '+err.message}
  finally{btn.disabled=false}
};

fillSubjectSelects();
if(session)loadQuestionList();
