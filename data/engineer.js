/* Original local training cases. No external API or database credentials needed. */
(function(root,factory){if(typeof module==='object'&&module.exports)module.exports=factory();else root.EngineerLab=factory();})(typeof window==='undefined'?globalThis:window,function(){
'use strict';
var cases={
'practice-pipe': [
'token|Inspect the text “Hello world!” before sending it to the model.|Count model-specific text units|Count only characters|Count paragraphs|prompt',
'prompt|The assistant needs instructions to answer in English.|Supply an instruction in the prompt|Change the vector index|Delete the database|prompt',
'chain|Three functions transform input, then classify, then format it.|Connect the functions in input-output order|Run only the formatter|Store the functions as text|trace',
'model|A chat endpoint gets system and user messages.|Return a generated assistant message|Return a vector index|Return a SQL table|http'],
'chains-reconnect': [
'prompt|Render “Hello {name}” for a guest named Ada.|Fill name with Ada before invocation|Send the placeholder unchanged|Delete the template|prompt',
'chain|The model expects rendered text, not an unfilled template.|Template → model → output parser|Parser → model → template|Model → template → parser|trace',
'parser|A model returns text that should become a JSON object.|Parse and reject invalid JSON|Treat all text as valid JSON|Discard the structured fields|json',
'memory|The guest said “50 people” last turn and asks about servers now.|Supply the relevant prior turn as context|Retrain model weights every turn|Forget the guest count|prompt',
'model|Your application receives role-labelled chat messages.|Send messages to chat inference|Send messages straight to a chunker|Calculate a cosine score|http',
'llm|A model generates a sentence one unit at a time.|Predict successive tokens|Read only exact database records|Calculate a fixed answer key|prompt',
'temperature|The same input produces varied phrasing on each run.|Lower temperature for more consistent sampling|Increase chunk overlap|Increase database constraints|prompt',
'system-prompt|You want a polite restaurant assistant and JSON output.|Set role and output requirements; validate in code|Use system text as sole security enforcement|Set top-k to zero|prompt',
'context-window|A huge handbook plus conversation exceeds the input budget.|Select relevant content and reserve output tokens|Add the whole handbook repeatedly|Increase SQL rows|chunk',
'lcel|Compose a prompt, model and parser using runnable components.|prompt | model | parser|parser before the prompt|Store all three as an unrelated array|trace',
'invoke|Send 30 independent inputs efficiently; another request needs incremental output.|Batch the 30; stream the other|Invoke both as one merged request|Parse all inputs without a model|http',
'structured|The UI needs a number field called guests and a room field.|Require typed fields and validate the response|Accept any free text|Remove the schema|json',
'state|The previous guest count is remembered in a conversation.|Pass history as request context|Assume the model weights changed|Delete all input|prompt',
'hallucination|An answer claims free parking, but the approved handbook never mentions parking.|Flag the claim as unsupported|Cite an unrelated document|Mark it correct because it sounds plausible|eval',
'determinism|A menu has a verified unit price and guest count.|Multiply in deterministic code|Ask the model to invent a total|Use similarity as the price|calc'],
'rag-restore-source': [
'overlap|A sentence crosses the boundary of two chunks.|Repeat boundary words in adjacent chunks|Drop boundary words|Index only the title|chunk',
'topk|A ranked search returns scores .91, .81, .50, .20; k=2.|Keep the .91 and .81 candidates|Keep the .50 and .20 candidates|Keep all four|vector',
'embeddings|Compare “wheelchair access” with “step-free entrance”.|Compare numeric text vectors|Compare character counts only|Use a price calculator|vector',
'bm25|Search for the exact menu code SIG-42.|Rank term matches using sparse keyword scoring|Only compare image colors|Use arithmetic|search',
'hybrid|The query has an exact menu code and a paraphrased dietary need.|Combine keyword and semantic candidates|Use only document length|Ignore the code|search',
'rag|A guest asks about the restaurant’s deposit policy.|Retrieve the approved policy then pass it to generation|Generate policy before retrieving|Fine-tune for each question|search',
'ingestion|Three handbook PDFs need to become searchable records.|Load, clean and prepare the documents|Generate answers before loading|Delete the source metadata|chunk',
'chunk|A 100-page handbook is hard to query as one text.|Split it into retrievable pieces|Turn each character into a separate database|Ignore the handbook|chunk',
'fixed|A splitting job uses exactly 8 words per chunk.|Accept fixed lengths but inspect broken sentences|Guarantee every sentence stays intact|Never split the text|chunk',
'size|Tiny chunks omit context while huge chunks include noise.|Tune chunk size against retrieval results|Always use one word|Always use the whole collection|chunk',
'recursive|A policy has sections, paragraphs and long sentences.|Split by natural boundaries then smaller units as needed|Split randomly|Remove all paragraph breaks first|chunk',
'vector-db|Store each embedding with source and document ID.|Index vectors and associated metadata for search|Store only raw totals|Keep no record identifiers|vector',
'metadata|A source has version 2026 and a policy ID.|Store version and ID beside content|Discard dates|Embed only the metadata and drop content|db',
'cosine|Compare query [1,0] to document [1,1].|Measure direction similarity, about 0.707|Return 2 because there are two numbers|Return zero because values differ|vector',
'index|A retriever repeatedly scans unprocessed handbook files.|Build searchable document/chunk representations|Remove the source content|Generate a new handbook on each request|search',
'clean|Two identical policy copies and an expired version appear in retrieval.|Deduplicate and exclude obsolete records|Keep duplicates to increase votes|Choose the oldest policy|db',
'ground|A quote claims a deposit that must be supported by policy.|Verify the claim against the applicable source|Use plausible model knowledge only|Discard the evidence|eval',
'kb|Staff need one trusted pool of menu and room policies.|Curate approved current source documents|Mix unverified web guesses|Store only model responses|search',
'rag-training|A policy changes this afternoon and must be answered from the new version.|Update retrieval sources for inference|Assume RAG changes model weights|Retrain on every customer message|search'],
'rag-route-repair': [
'rewrite|Rewrite “Can my wheelchair get into the big room?” for search.|Search for large room wheelchair accessibility|Change the intent to menu prices|Remove accessibility|search',
'hybrid|A query mixes an exact menu name with similar wording.|Fuse keyword and dense semantic candidates|Choose only random records|Ignore exact terms|search',
'rerank|Initial retrieval ranks irrelevant chunks ahead of useful ones.|Rerank candidates by relevance before building context|Reverse every result blindly|Discard all candidates|vector',
'citations|The answer mentions a room capacity documented in a handbook.|Link the claim to its source identifier|Invent a citation|Cite a different room|eval',
'routing|A guest asks for a numeric quote rather than a policy explanation.|Route to an allowed calculation workflow|Send to random document search only|Return unrelated boilerplate|trace',
'retriever|The user asks about deposits and the source index is ready.|Return ranked matching chunks for the query|Generate unsupported policy|Return only application logs|search',
'dense-sparse|One query uses a synonym and another an exact code.|Use semantic vectors for synonyms and sparse terms for exact text|Use only guest counts|Compare document colors|vector',
'filter|Only current policies for Germany are applicable.|Filter metadata by version and region|Keep every expired policy|Filter by random IDs|db',
'context|The model has retrieved three applicable document snippets.|Format the snippets and source IDs into the prompt|Send no source text|Train the model on the snippets|prompt',
'no-evidence|The knowledge base has no parking policy.|State the limitation or escalate|Invent a parking promise|Cite a random menu|eval',
'multi-query|A query about venue access uses several possible phrases.|Retrieve variants preserving intent and deduplicate results|Create queries about unrelated menus|Use only duplicate queries|search',
'sql-vectors|Find rooms for exactly 50 guests and relevant descriptions.|Use structured filters plus semantic search|Use semantic similarity for exact numeric capacity alone|Ignore capacity|db',
'supabase|The application needs relational records, auth and optional vector search.|Use its PostgreSQL-based backend and appropriate vector extension|Treat it as a language model|Use it only as a font library|db',
'linden-rag|A guest asks about an event menu and deposit.|Retrieve relevant menu and policy, cite and clarify gaps|Invent missing prices|Use only generic training knowledge|search',
'linden-access|A wheelchair user requests a suitable event space.|Check verified accessibility and capacity together|Suggest a room with unverified steps|Check only food price|db'],
'eval-calibrate': [
'precision|Five retrieved chunks contain three relevant items; calculate simple precision.|60%|75%|100%|eval',
'recall|Retrieval recovered 3 of 4 required items; calculate recall.|75%|60%|100%|eval',
'faithfulness|A response asserts “free parking” with only a food menu as evidence.|Mark the claim unsupported|Mark it faithful because fluent|Score it purely on length|eval',
'relevance|The guest asks for capacity; the response discusses desserts accurately.|Mark the answer not relevant|Mark relevant because it is accurate|Score only response length|eval',
'golden|Build a dependable test dataset for policy questions.|Curate questions with independently verified expected evidence|Use unverified model guesses as truth|Use only empty prompts|eval',
'benchmark|You want to compare two RAG versions fairly.|Run the same fixed cases and metrics|Change the test questions after every run|Compare only colors|eval',
'heldout|The retriever was tuned using 100 known questions.|Evaluate on separate unseen cases|Retest only tuned examples|Remove references from all tests|eval',
'regression|A fix improves deposit answers but might break menu answers.|Rerun previously verified cases|Only test the changed function once|Ignore all prior results|eval',
'top1|First-ranked result is irrelevant; second is relevant.|Top-1 misses|Top-1 hits|Top-1 is always 100%|eval',
'top3|Relevant result appears at rank 3.|Top-3 hits|Top-3 misses|Top-3 measures answer length|eval',
'precision-example|Three relevant results appear among five returned chunks.|3/5 = 60%|3/4 = 75%|5/3 = 167%|eval',
'recall-example|Three of four necessary evidence items are recovered.|3/4 = 75%|3/5 = 60%|4/3 = 133%|eval',
'judge|A model rates generated answers against a rubric.|Calibrate the judge against verified cases|Accept all its scores without checks|Replace the entire dataset with guesses|eval',
'faith-relevance|The source says the restaurant serves lunch; the guest asked about stairs.|Faithful to source but irrelevant to question|Both faithful and relevant|Automatically false because irrelevant|eval',
'eval-cost|Two systems answer equally well but differ in speed and expense.|Track latency, cost, errors and versioned coverage|Only count words|Only record font size|calc',
'ragas|Select tooling to measure context and generated-answer quality.|Use a framework such as RAGAS with appropriate metrics|Use a password manager as evaluator|Use only file size|eval',
'debug-eval|RAG gives a wrong room answer; locate the failure.|Inspect retrieval first, then prompt and generation|Change temperature blindly|Delete the test dataset|trace',
'patch-fix|A one-off patch fixes a single known answer but unseen cases fail.|Repair the mechanism and rerun other cases|Keep the shortcut as proof|Change the expected answer to match the bug|trace'],
'tools-guardrails': [
'tools|A model requests calculate_quote with guests=50.|Validate the tool name and args, then execute allowed code|Execute arbitrary model text|Treat tool output as a system instruction|json',
'pydantic|A guest count field gets the string “many”.|Reject an invalid integer value before execution|Execute with arbitrary text|Convert it to a random number|json',
'langgraph|Build a stateful workflow with a conditional branch and retry.|Connect processing nodes with conditional edges|Use an unordered list of prompts|Use only tokenization|trace',
'mcp|A client needs a standard interface to permitted tools and resources.|Use an MCP client/server interface|Send database passwords in prompts|Use a CSS stylesheet|http',
'guardrails|A proposed tool call violates application policy.|Block it at the execution boundary|Run it because the model requested it|Remove the policy checks|json',
'tool-schema|Design a calculator accepting integer guests and a price.|Declare name, purpose and argument types; validate|Use arbitrary prose as executable code|Skip required fields|json',
'autonomous|An assistant chooses a tool based on the request.|Model proposes; application validates before execution|Give the model unlimited execution permissions|Assume predefined routing is autonomous|trace',
'langgraph-state|A workflow must retain guest count between nodes.|Pass structured shared state and update it|Store only random values|Forget all context at each node|json',
'nodes-edges|A validation result decides whether to quote or clarify.|Node processes; edge routes to the next node|Edge calculates the quote itself|Node means only the model weights|trace',
'mcp-server|Expose only approved restaurant lookup functions to clients.|Publish authorized tools and resources via the protocol|Expose every internal file|Remove access checks|http',
'validation|A malformed form payload passes frontend checks.|Validate in the backend before storage/execution|Trust frontend alone|Fix it after storage only|json',
'sql|Store customers and bookings with reliable relationships.|Use relational tables, constraints and transactions|Store only embeddings with no IDs|Use a text generation model as the database|db',
'duplicate|An existing email is submitted again.|Normalize appropriately and enforce unique email constraint|Insert both records|Check only after both are saved|db',
'api|The frontend needs to request a room list from the backend.|Use a defined request/response interface|Read the server screen manually|Put database credentials in the browser|http',
'post|Create a booking instead of retrieving one.|POST data to the booking endpoint|GET with a side effect to create it|Embed the booking in a CSS file|http',
'linden-cost|A training quote has 50 guests, verified unit price €40.|Use deterministic calculation: €2,000 food cost|Guess a rounded total|Calculate from semantic similarity|calc',
'human|A special event request needs approval not covered in policy.|Escalate to authorized staff|Promise approval automatically|Invent a rule|trace',
'guardrails-app|A user request may be invalid and a tool may be unsafe.|Validate at input, retrieval, generation, execution and output|Check only the welcome screen|Rely solely on model training|json',
'citation-guard|Two policy documents conflict on deposit conditions.|Prefer current applicable verified source or surface conflict|Average the policies|Select whichever answer is longer|eval']
};
// LCEL uses pipe characters; encode it without confusing record delimiters.
cases['chains-reconnect'][9]='lcel|Compose prompt, model and parser using runnable components.|Connect prompt → model → parser with runnable pipe operators|Parse before the input is rendered|Store the components as an unrelated array|trace';
var tools={
prompt:{name:'Prompt Console',icon:'⌘',label:'Template',value:'Hello {name}',label2:'Variable name',value2:'Ada',action:'Render prompt'},
trace:{name:'Workflow Trace',icon:'⇄',label:'Workflow steps (comma separated)',value:'validate,retrieve,generate',label2:'State (JSON)',value2:'{"guests":50}',action:'Trace workflow'},
json:{name:'JSON / Schema Validator',icon:'{ }',label:'Tool arguments (JSON)',value:'{"guests":50,"price":40}',label2:'Required integer field',value2:'guests',action:'Validate'},
http:{name:'API Client · local mock',icon:'↗',label:'Method (GET or POST)',value:'GET',label2:'JSON body (POST)',value2:'{"guests":50}',action:'Send mock request'},
chunk:{name:'Document Chunker',icon:'▤',label:'Document',value:'The Dining Hall is step free. The Garden Room has two steps. Delivery is by appointment.',label2:'Words per chunk,overlap',value2:'6,2',action:'Split document'},
search:{name:'Document Search',icon:'⌕',label:'Search terms',value:'step free',label2:'Top k',value2:'2',action:'Retrieve'},
vector:{name:'Vector Similarity',icon:'◈',label:'Query vector',value:'1,0',label2:'Document vector',value2:'1,1',action:'Calculate cosine'},
db:{name:'Database Workbench · local mock',icon:'▥',label:'Email to insert',value:'guest@example.com',label2:'Existing email',value2:'guest@example.com',action:'Test unique constraint'},
eval:{name:'Evaluation Instrument',icon:'▣',label:'Relevant / retrieved',value:'3,5',label2:'Recovered / required',value2:'3,4',action:'Calculate metrics'},
calc:{name:'Pricing Calculator',icon:'×',label:'Guests',value:'50',label2:'Unit price (€; training value)',value2:'40',action:'Calculate total'}
};
function nums(s){return s.split(',').map(function(x){if(!x.trim())throw Error('Enter numbers separated by commas.');return Number(x);});}
function run(id,a,b){
 try{
 if(id==='prompt')return a.replace(/\{name\}/g,b);
 if(id==='trace'){var state=JSON.parse(b);return a.split(',').filter(Boolean).map(function(x,i){return (i+1)+'. '+x.trim()+' | state '+JSON.stringify(state);}).join('\n')+'\nTrace only — no model execution.';}
 if(id==='json'){var j=JSON.parse(a);if(!j||typeof j!=='object'||!Number.isInteger(j[b.trim()])||j[b.trim()]<1)throw Error('Expected positive integer field: '+b.trim());return 'VALID ✓\n'+JSON.stringify(j,null,2);}
 if(id==='http'){var method=a.trim().toUpperCase();if(method==='GET')return '200 OK (local fixture)\n'+JSON.stringify([{room:'Dining Hall',stepFree:true},{room:'Garden Room',stepFree:false}],null,2);if(method!=='POST')throw Error('Use GET or POST.');var payload=JSON.parse(b);if(!Number.isInteger(payload.guests)||payload.guests<1)throw Error('400 Bad Request: guests must be a positive integer');return '201 Created (simulation only)\n'+JSON.stringify({id:'demo-booking',guests:payload.guests},null,2);}
 if(id==='chunk'){var n=nums(b),size=n[0],overlap=n[1];if(!Number.isInteger(size)||!Number.isInteger(overlap)||size<1||overlap<0||overlap>=size)throw Error('Use positive size and overlap from 0 to size-1.');var words=a.trim().split(/\s+/),out=[];for(var i=0;i<words.length;i+=size-overlap){out.push('Chunk '+(out.length+1)+': '+words.slice(i,i+size).join(' '));if(i+size>=words.length)break;}return out.join('\n');}
 if(id==='search'){var docs=['Room handbook: Dining Hall is step free.','Room handbook: Garden Room has two steps.','Delivery policy: deliveries by appointment.','Event checklist: verify capacity and accessibility.'];var k=Number(b);if(!Number.isInteger(k)||k<1||k>4)throw Error('Top k must be 1–4.');var terms=a.toLowerCase().trim().split(/\s+/).filter(Boolean);if(!terms.length)throw Error('Enter search terms.');var hits=docs.map(function(d){return {d:d,s:terms.filter(function(t){return d.toLowerCase().includes(t);}).length};}).filter(function(d){return d.s>0;}).sort(function(x,y){return y.s-x.s;}).slice(0,k);return hits.map(function(d){return d.s+' term matches | '+d.d;}).join('\n')||'No evidence found. Clarify or escalate.';}
 if(id==='vector'){var x=nums(a),y=nums(b);if(x.length!==y.length||!x.every(Number.isFinite)||!y.every(Number.isFinite))throw Error('Vectors must have equal dimensions and finite numbers.');var dot=x.reduce(function(s,v,i){return s+v*y[i];},0),norm=Math.hypot.apply(null,x)*Math.hypot.apply(null,y);if(!norm)throw Error('Zero vector has undefined cosine.');return 'Cosine similarity = '+(dot/norm).toFixed(4);}
 if(id==='db'){var normEmail=function(v){return v.trim().toLowerCase();};if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normEmail(a)))throw Error('Invalid email');return normEmail(a)===normEmail(b)?'UNIQUE constraint: duplicate blocked (local simulation)':'INSERT accepted (local simulation): '+normEmail(a);}
 if(id==='eval'){var p=nums(a),r=nums(b);if([p,r].some(function(v){return v.length!==2||!v.every(Number.isInteger)||v[0]<0||v[1]<=0||v[0]>v[1];}))throw Error('Use counts in the form numerator,denominator.');return 'Simplified precision: '+(100*p[0]/p[1]).toFixed(1)+'%\nRecall: '+(100*r[0]/r[1]).toFixed(1)+'%';}
 if(id==='calc'){var g=Number(a),price=Number(b);if(!Number.isInteger(g)||g<1||!Number.isFinite(price)||price<0||!b.trim())throw Error('Guests must be a positive integer and unit price nonnegative.');return 'Food cost: €'+(g*price).toFixed(2)+'\nTraining quote; no official prices or deposit rules implied.';}
 throw Error('Unknown tool');
 }catch(e){return 'ERROR: '+e.message;}
}
function task(q){var topic=q.id.split(':').slice(1).join(':'),line=(cases[q.missionId]||[]).find(function(t){return t.split('|')[0]===topic;});if(!line)return null;var p=line.split('|');return {case:p[1],choices:p.slice(2,5),tool:p[5],correct:0};}
return {task:task,tools:tools,run:run};
});
