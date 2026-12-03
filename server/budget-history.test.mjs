import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {test} from 'node:test';
import {createContext, runInContext} from 'node:vm';

const script = name => readFileSync(new URL(`../public/modulos/cotizaciones/${name}`, import.meta.url), 'utf8');
const appScript = script('app.js');
const apiScript = script('api-client.js');

function moduleUnderTest(request){
  const storage = new Map();
  const window = {
    location:{search:'?modo=presupuesto'},
    addEventListener(){},
    parent:{intranetFrame:{request}},
  };
  const app = {innerHTML:'', querySelector:()=>null};
  const document = {
    readyState:'loading',
    addEventListener(){},
    getElementById:id=>id === 'app' ? app : null,
    querySelector:()=>null,
  };
  const context = createContext({
    URLSearchParams, console, window, document,
    localStorage:{
      getItem:key=>storage.get(key),
      setItem:(key, value)=>storage.set(key, value),
      removeItem:key=>storage.delete(key),
    },
  });
  runInContext(apiScript, context);
  runInContext(appScript, context);
  return {app, run:code=>runInContext(code, context)};
}

test('loads every batch and searches the whole budget history without mixing quotes', async ()=>{
  const rows = Array.from({length:502}, (_, i)=>({
    id:i + 1, pre_numero:`PRE-${i + 1}`, cliente_nombre:`Cliente ${i + 1}`,
  }));
  rows[501] = {...rows[501], cliente_nombre:'Comercial Álvarez SpA', cliente_rut:'12.345.678-K'};
  rows.push({id:503, numero:19000, cliente_nombre:'Comercial Álvarez SpA', cliente_rut:'12345678K'});
  const queries = [];
  const {app, run} = moduleUnderTest(async (path, query)=>{
    assert.equal(path, '/data/query');
    assert.equal(query.table, 'cotizacion_documentos');
    queries.push(query);
    return {data:{data:rows.slice(query.offset, query.offset + query.limit)}, error:null};
  });
  await run("initSupabase(); activeCompanyId = 'empresa-prueba'; loadSavedDocs()");
  assert.deepEqual(queries.map(({offset, limit})=>[offset, limit]), [[0,250], [250,250], [500,250]]);
  assert.ok(queries.every(query=>query.filters.some(f=>f.column === 'empresa_id' && f.value === 'empresa-prueba')));
  assert.match(app.innerHTML, /Mostrando 1 a 50 de 502 presupuestos/);
  run('setBudgetPage(11)');
  assert.match(app.innerHTML, /Mostrando 501 a 502 de 502 presupuestos/);
  assert.match(app.innerHTML, /PRESUPUESTO PRE-502/);
  for (const search of ['alvarez comercial', '12.345.678-k', '12345678K', '12345678-k', 'PRE-502']) {
    run(`setBudgetSearch(${JSON.stringify(search)})`);
    assert.match(app.innerHTML, /Mostrando 1 a 1 de 1 presupuestos/);
    assert.match(app.innerHTML, /PRESUPUESTO PRE-502/);
    assert.doesNotMatch(app.innerHTML, /19000/);
  }
  run("setBudgetSearch('sin coincidencias')");
  assert.match(app.innerHTML, /No se encontraron presupuestos con esa búsqueda/);
});

test('selects clients from old budgets and copies only their editable client data', ()=>{
  const {app, run} = moduleUnderTest();
  run(`saved = [
    {id:'old-budget', doc:{cliente:'Áridos Río Azul', rut:'761714503', clienteId:'no-longer-registered',
      contactoId:'old-contact', contacto:'Contacto ficticio', telefono:'987654321', email:'contacto@example.test',
      direccion:'Dirección ficticia', preNumero:'PRE-098', observaciones:'No se debe copiar'}},
    {id:'same-client', doc:{cliente:'Áridos Río Azul', rut:'76.171.450-3', preNumero:'PRE-003'}},
    {id:'other-client', doc:{cliente:'Áridos Río Azul', rut:'11.111.111-1', preNumero:'PRE-021'}},
  ];`);
  run("setClientSearch('761714503')");
  assert.match(app.innerHTML, /value="budget:old-budget"[^>]*>Áridos Río Azul · 76\.171\.450-3 · Presupuesto anterior/);
  assert.doesNotMatch(app.innerHTML, /value="budget:same-client"/);
  assert.doesNotMatch(app.innerHTML, /value="budget:other-client"/);
  run("selectRegisteredClient('budget:old-budget')");
  assert.equal(run('state.clienteId'), null);
  assert.equal(run('state.contactoId'), null);
  assert.equal(run('state.contacto'), 'Contacto ficticio');
  assert.equal(run('state.rut'), '76.171.450-3');
  assert.equal(run('state.preNumero'), '');
  assert.doesNotMatch(run('state.observaciones'), /No se debe copiar/);
  assert.equal(run("clientPreviousDocuments().some(item=>item.id === 'same-client')"), true);
  assert.equal(run("clientPreviousDocuments().some(item=>item.id === 'other-client')"), false);
});

test('keeps the agenda entry and searches by the name used on its old budget', ()=>{
  const {app, run} = moduleUnderTest();
  run(`availableClients = [{id:'agenda-id', razon_social:'Nueva Razón SpA', rut:'76.171.450-3'}];
    saved = [{id:'budget-id', doc:{cliente:'Nombre Antiguo SpA', rut:'761714503', preNumero:'PRE-123'}}];
    setClientSearch('nombre antiguo');`);
  assert.match(app.innerHTML, /value="agenda-id"[^>]*>Nueva Razón SpA/);
  assert.doesNotMatch(app.innerHTML, /value="budget:budget-id"/);
});

test('finds a budget by its exact folio with or without prefix and leading zeros', async ()=>{
  const rows = [
    {id:'rut-hit', pre_numero:'PRE-00400', cliente_rut:'76000590'},
    {id:'different', pre_numero:'PRE-000590'},
    {id:'legacy', pre_numero:'59'},
    {id:'issued', pre_numero:'PRE-00059'},
    {id:'imported', pre_numero:'IMP-PRE-59-0030', origen_documento:'importado', data:{folioOriginal:'PRE-59'}},
    {id:'import-sequence', pre_numero:'IMP-PRE-80-00059', origen_documento:'importado', data:{folioOriginal:'PRE-80'}},
  ];
  const {app, run} = moduleUnderTest(async ()=>({data:{data:rows}, error:null}));
  await run('initSupabase(); loadSavedDocs()');
  for (const folio of ['00059', '59', 'PRE-00059', 'pre 59']) {
    run(`setBudgetSearch(${JSON.stringify(folio)})`);
    assert.match(app.innerHTML, /PRESUPUESTO PRE-00059<\/b>/);
    assert.match(app.innerHTML, /PRESUPUESTO 59<\/b>/);
    assert.match(app.innerHTML, /PRESUPUESTO IMP-PRE-59-0030<\/b>/);
    assert.match(app.innerHTML, /Folio original: PRE-59/);
    assert.doesNotMatch(app.innerHTML, /PRESUPUESTO (?:PRE-000590|IMP-PRE-80-00059)<\/b>/);
  }
  run("setBudgetSearch('00059')");
  assert.ok(app.innerHTML.indexOf('PRESUPUESTO PRE-00059</b>') < app.innerHTML.indexOf('PRESUPUESTO PRE-00400</b>'));
  run("setBudgetSearch('IMP-PRE-59-0030')");
  assert.match(app.innerHTML, /Mostrando 1 a 1 de 1 presupuestos/);
});
