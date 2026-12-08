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
