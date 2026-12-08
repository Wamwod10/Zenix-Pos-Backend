import {z} from 'zod';
import {assertOrganizationStore,assertStoreScope} from '../lib/storeScope.js';
import {createBootstrapDateParts} from '../lib/bootstrapDates.js';
const labels={receive:'Kirim',add:'Qo‘shish',subtract:'Ayirish',sale:'Savdo',return:'Qaytarish',transfer_out:'Transfer chiqimi',transfer_in:'Transfer kirimi',transfer_cancel:'Transfer qaytimi',count:'Inventarizatsiya'};
export const movementTypes=Object.freeze(labels);
export const movementPageSchema=z.object({storeId:z.string().uuid(),q:z.string().trim().max(150).default(''),type:z.enum(['all',...Object.keys(labels)]).default('all'),limit:z.coerce.number().int().min(1).max(100).default(50),offset:z.coerce.number().int().min(0).max(100000000).default(0)}).strict();
export async function inventoryMovementPage(db,user,raw){
 const input=movementPageSchema.parse(raw),org=user.organizationId;
 assertStoreScope(user,input.storeId);
 await assertOrganizationStore(db,org,input.storeId,{activeOnly:false});
 const filter=`FROM stock_movements sm JOIN products p ON p.id=sm.product_id AND p.organization_id=sm.organization_id
 LEFT JOIN users u ON u.id=sm.created_by AND u.organization_id=sm.organization_id
 WHERE sm.organization_id=$1 AND sm.store_id=$2
 AND ($3='all' OR ($3='add' AND sm.type='adjust' AND sm.quantity>=0) OR ($3='subtract' AND sm.type='adjust' AND sm.quantity<0) OR sm.type::text=$3)
 AND ($4='' OR strpos(lower(concat_ws(' ',p.name,p.sku,p.barcode,sm.reason,u.name)),lower($4))>0)`;
 const args=[org,input.storeId,input.type,input.q];
 const total=Number((await db.query('SELECT count(*) AS total '+filter,args)).rows[0].total);
 const {rows}=await db.query('SELECT sm.*,p.name AS product_name,u.name AS user_name '+filter+' ORDER BY sm.created_at DESC,sm.id DESC LIMIT $5 OFFSET $6',[...args,input.limit,input.offset]);
 const dateParts=createBootstrapDateParts(user.organizationTimezone||'Asia/Tashkent');
 const movements=rows.map(row=>{const parts=dateParts(row.created_at),typeCode=row.type==='adjust'?(Number(row.quantity)>=0?'add':'subtract'):row.type;return {id:row.id,storeId:row.store_id,user:row.user_name||'',createdAt:row.created_at,date:parts.date+' · '+parts.time,dateISO:parts.dateISO,productId:row.product_id,product:row.product_name,typeCode,type:labels[typeCode]||typeCode,qty:Math.abs(Number(row.quantity)),before:Number(row.before_quantity),after:Number(row.after_quantity),reason:row.reason||''}});
 return {movements,total,limit:input.limit,offset:input.offset,hasMore:input.offset+input.limit<total};
}
