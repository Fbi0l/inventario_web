// Execute com PGlite instalado: node tests/revisao-1-12-db.cjs
// Valida ATUALIZACAO_1_12_0_REVISAO.sql em banco ficticio: datas, conta bloqueada e convites de quem perdeu o acesso.
const {PGlite}=require('@electric-sql/pglite'),fs=require('node:fs'),assert=require('node:assert/strict');
const sql=f=>fs.readFileSync(f+'.sql','utf8');
(async()=>{
 const db=new PGlite();
 await db.exec(`CREATE ROLE anon; CREATE ROLE authenticated; CREATE ROLE service_role BYPASSRLS;
 CREATE SCHEMA storage;
 CREATE TABLE storage.buckets(id text PRIMARY KEY,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
 CREATE TABLE storage.objects(id uuid PRIMARY KEY DEFAULT gen_random_uuid(),bucket_id text REFERENCES storage.buckets(id),name text);
 ALTER TABLE storage.objects ENABLE ROW LEVEL SECURITY;
 CREATE SCHEMA auth; CREATE TABLE auth.users(id uuid PRIMARY KEY,email text,banned_until timestamptz,deleted_at timestamptz);
 CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
 CREATE FUNCTION auth.role() RETURNS text LANGUAGE sql AS $$ SELECT nullif(current_setting('request.jwt.claim.role',true),'') $$;
 GRANT USAGE ON SCHEMA public,auth TO anon,authenticated,service_role;
 INSERT INTO auth.users(id,email) VALUES('20000000-0000-0000-0000-000000000001','usuario@inventariosys.com');`);
 await db.exec(sql('supabase_schema').replace('create extension if not exists pgcrypto;',''));
 await db.exec('GRANT SELECT,INSERT,UPDATE,DELETE ON public.equipamentos,public.movimentacoes TO authenticated;');
 for(const f of ['ATUALIZACAO_PERFIS','ATUALIZACAO_ARQUIVAMENTO_CICLOS','ATUALIZACAO_TERMOS_PDF','ATUALIZACAO_PRIVACIDADE_TERMOS',
  'ATUALIZACAO_CONVITES_CADASTRO','ATUALIZACAO_1_4_1_EXCLUSAO_USUARIOS','ATUALIZACAO_1_4_2_SEGURANCA_RPCS','ATUALIZACAO_1_4_4_INTEGRIDADE','ATUALIZACAO_1_5_4_CONVITES_ADMIN_EXCLUIDO'])
  await db.exec(sql(f));
 const [ADM,ADM2,OPE]=[1,2,3].map(n=>`20000000-0000-0000-0000-00000000000${n}`);
 for(const [u,perfil,nome] of [[ADM,'administrador','Administrador Um'],[ADM2,'administrador','Administrador Dois'],[OPE,'operador','Operador Teste']]){
  if(u!==ADM)await db.query('INSERT INTO auth.users(id,email)VALUES($1,$2)',[u,u.slice(-1)+'@example.invalid']);
  await db.query('INSERT INTO perfis_usuarios(usuario_id,perfil)VALUES($1,$2) ON CONFLICT(usuario_id) DO UPDATE SET perfil=excluded.perfil',[u,perfil]);
  await db.query("INSERT INTO dados_retirantes(usuario_id,nome,cpf)VALUES($1,$2,'52998224725')",[u,nome]);
 }
 const as=async(u,role='authenticated')=>{await db.exec('RESET ROLE');
  await db.query("SELECT set_config('request.jwt.claim.sub',$1,false),set_config('request.jwt.claim.role',$2,false)",[u||'',role]);await db.exec('SET ROLE '+role);};
 const root=()=>db.exec('RESET ROLE');
 const val=async(q,a=[])=>Object.values((await db.query(q,a)).rows[0])[0];
 const novo=tag=>val("INSERT INTO equipamentos(descricao,tag,criado_por)VALUES('Item',$1,$2) RETURNING id",[tag,ADM]);
 const retirar=(eq,quando)=>val(`SELECT registrar_retirada_termo($1,$2,null,${quando},null,'Bom',null,'Sede',false)`,[eq,OPE]);
 const devolver=(mov,quando)=>db.query(`SELECT registrar_devolucao_termo($1,${quando},'Bom',null,'Sem alterações aparentes')`,[mov]);

 // Registro antigo, de antes da migracao: retirada gravada no futuro.
 await as(ADM);const antigo=await novo('T-0');const movAntigo=await retirar(antigo,"now()+interval '5 days'");
 await root();await db.exec(sql('ATUALIZACAO_1_12_0_REVISAO'));await db.exec(sql('ATUALIZACAO_1_12_0_REVISAO')); // pode repetir

 // 1) Datas.
 await as(ADM);const eq=await novo('T-1');
 for(const q of ["now()+interval '2 years'","'infinity'::timestamptz","'1800-01-01'::timestamptz"])await assert.rejects(()=>retirar(eq,q),/data da retirada/);
 assert.equal(await val('SELECT situacao FROM equipamentos WHERE id=$1',[eq]),'Disponível','retirada recusada nao muda a situacao');
 const mov=await retirar(eq,"now()+interval '2 minutes'"); // relogio um pouco adiantado
 await assert.rejects(()=>devolver(mov,"now()+interval '1 year'"),/data da devolucao/);
 await devolver(mov,"now()+interval '3 minutes'");
 assert.equal(await val('SELECT situacao FROM equipamentos WHERE id=$1',[eq]),'Disponível');
 // O registro antigo nao fica preso: aceita a devolucao na mesma data da retirada.
 await assert.rejects(()=>devolver(movAntigo,"now()+interval '30 days'"),/data da devolucao/);
 await devolver(movAntigo,"(SELECT retirada_em FROM movimentacoes WHERE id='"+movAntigo+"')");
 const ciclo=await val("SELECT arquivar_inventario('Ciclo')");await db.query('SELECT restaurar_inventario($1)',[ciclo]);

 // 2) Conta bloqueada perde o acesso na hora, mesmo com o login valido.
 const cpfs=()=>val('SELECT count(*)::int FROM dados_retirantes'),itens=()=>val('SELECT count(*)::int FROM equipamentos');
 await as(ADM2);assert.equal(await cpfs(),3);assert.ok(await itens()>0);
 await root();await db.query("UPDATE auth.users SET banned_until=now()+interval '1 day' WHERE id=$1",[ADM2]);
 await as(ADM2);assert.equal(await cpfs(),0);assert.equal(await itens(),0);
 await assert.rejects(()=>db.query('SELECT * FROM listar_retirantes()'),/Sem permissao/);
 assert.equal((await db.query("UPDATE equipamentos SET descricao='x' WHERE id=$1",[eq])).affectedRows,0);
 await as(ADM);assert.equal(await cpfs(),3,'os demais administradores continuam com acesso');

 // 3) Convites: so valem enquanto quem gerou for administrador ativo.
 await root();
 for(const [h,u] of [['h-ativo',ADM],['h-bloqueado',ADM2],['h-rebaixado',OPE]])await db.query("INSERT INTO convites_cadastro(token_hash,criado_por,expira_em)VALUES($1,$2,now()+interval '1 day')",[h,u]);
 await as('','service_role');
 const reservar=h=>val('SELECT reservar_convite_cadastro($1,gen_random_uuid())',[h]);
 assert.equal(await reservar('h-ativo'),true);assert.equal(await reservar('h-ativo'),false,'reserva dupla');
 assert.equal(await reservar('h-bloqueado'),false);assert.equal(await reservar('h-rebaixado'),false);
 await root();await db.query('UPDATE auth.users SET banned_until=null WHERE id=$1',[ADM2]);
 await as('','service_role');assert.equal(await reservar('h-bloqueado'),true,'desbloqueado volta a valer');
 await as(ADM);await assert.rejects(()=>reservar('h-ativo'),/permission denied/);
 await db.close();
 console.log('Revisao 1.12.0 (banco) aprovada: datas validas, conta bloqueada sem acesso e convites de quem perdeu o acesso recusados.');
})().catch(e=>{console.error(e);process.exit(1)});
