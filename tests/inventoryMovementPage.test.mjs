import test from 'node:test';import assert from 'node:assert/strict';
import {inventoryMovementPage,movementPageSchema} from '../src/services/inventoryMovementPage.js';
const storeId='11111111-1111-4111-8111-111111111111',org='22222222-2222-4222-8222-222222222222';
test('movement history is scoped, paginated and uses stable ordering',async()=>{
 const calls=[],db={query:async(sql,args)=>{calls.push({sql,args});if(sql.includes('FROM stores'))return {rows:[{id:storeId,active:true}]};if(sql.startsWith('SELECT count'))return {rows:[{total:'3501'}]};return {rows:[{id:'m',store_id:storeId,type:'adjust',quantity:'-2',before_quantity:'5',after_quantity:'3',created_at:'2026-11-01T00:00:00Z'}]}}};
 const result=await inventoryMovementPage(db,{organizationId:org,appRole:'OWNER'},{storeId,q:'%_x',type:'subtract',offset:3000,limit:50});
 assert.equal(result.total,3501);assert.equal(result.hasMore,true);assert.equal(result.movements[0].typeCode,'subtract');
 for(const c of calls.slice(1)){assert.match(c.sql,/sm.organization_id=\$1 AND sm.store_id=\$2/);assert.deepEqual(c.args.slice(0,4),[org,storeId,'subtract','%_x'])}
 assert.match(calls[2].sql,/ORDER BY sm.created_at DESC,sm.id DESC LIMIT \$5 OFFSET \$6/);
 await assert.rejects(()=>inventoryMovementPage(db,{organizationId:org,appRole:'WAREHOUSE',storeId:'33333333-3333-4333-8333-333333333333'},{storeId}),{code:'STORE_FORBIDDEN'});
 for(const bad of [{limit:101},{type:'invalid'},{offset:-1}])assert.equal(movementPageSchema.safeParse({storeId,...bad}).success,false);
});

test('PostgreSQL movement history returns records beyond 3000 and rejects cross-branch access',{skip:!process.env.TEST_DATABASE_URL},async()=>{
 const {assertSafeTestDatabaseUrl}=await import('../scripts/assertTestDatabase.js');
 assertSafeTestDatabaseUrl(process.env.TEST_DATABASE_URL,{nodeEnv:process.env.NODE_ENV});
 assert.equal(process.env.NODE_ENV,'test');
 const {default:pg}=await import('pg'),db=new pg.Client({connectionString:process.env.TEST_DATABASE_URL});
 await db.connect();await db.query('BEGIN');
 try{
  const org=(await db.query("INSERT INTO organizations(name) VALUES('Movement page fixture') RETURNING id")).rows[0].id;
  const store=(await db.query("INSERT INTO stores(organization_id,name) VALUES($1,'Branch') RETURNING id",[org])).rows[0].id;
  const other=(await db.query("INSERT INTO stores(organization_id,name) VALUES($1,'Other branch') RETURNING id",[org])).rows[0].id;
  const product=(await db.query("INSERT INTO products(organization_id,name) VALUES($1,'Movement fixture') RETURNING id",[org])).rows[0].id;
  await db.query(`INSERT INTO stock_movements(organization_id,store_id,product_id,type,quantity,before_quantity,after_quantity,reason,created_at)
  SELECT $1,$2,$3,'adjust',-1,2,1,CASE WHEN i=1 THEN 'literal %_ search' ELSE 'ordinary' END,now()-i*interval '1 second' FROM generate_series(1,3501) i`,[org,store,product]);
  await db.query("INSERT INTO stock_movements(organization_id,store_id,product_id,type,quantity,before_quantity,after_quantity) VALUES($1,$2,$3,'receive',1,0,1)",[org,other,product]);
  const user={organizationId:org,appRole:'WAREHOUSE',storeId:store};
  const last=await inventoryMovementPage(db,user,{storeId,type:'subtract',offset:3500,limit:50});
  assert.equal(last.total,3501);assert.equal(last.movements.length,1);assert.equal(last.hasMore,false);
  assert.equal((await inventoryMovementPage(db,user,{storeId,q:'%_'})).total,1);
  assert.equal((await inventoryMovementPage(db,user,{storeId,type:'receive'})).total,0);
  await assert.rejects(()=>inventoryMovementPage(db,user,{storeId:other}),{code:'STORE_FORBIDDEN'});
 }finally{await db.query('ROLLBACK');await db.end()}
});
