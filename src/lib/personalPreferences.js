import {z} from 'zod';
export const SUPPORTED_LOCALES=Object.freeze(['uz-Latn','uz-Cyrl','ru']);
const uiPreferences=z.record(z.string(),z.any()).superRefine((value,ctx)=>{
 if(Object.hasOwn(value,'locale')&&!SUPPORTED_LOCALES.includes(value.locale))ctx.addIssue({code:'custom',path:['locale'],message:'Unsupported locale'});
});
export const personalPreferenceSchema=z.object({uiPreferences:uiPreferences.optional(),selectedStoreId:z.string().uuid().nullable().optional()});
