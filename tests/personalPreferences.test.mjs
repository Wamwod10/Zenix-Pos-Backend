import test from 'node:test';import assert from 'node:assert/strict';
import {personalPreferenceSchema as schema,SUPPORTED_LOCALES} from '../src/lib/personalPreferences.js';
test('locale is a validated per-user UI preference without modifying existing preference contracts',()=>{
 for(const locale of SUPPORTED_LOCALES)assert.deepEqual(schema.parse({uiPreferences:{theme:'dark',locale}}),{uiPreferences:{theme:'dark',locale}});
 assert.deepEqual(schema.parse({uiPreferences:{theme:'light'}}),{uiPreferences:{theme:'light'}});
 assert.deepEqual(schema.parse({selectedStoreId:null}),{selectedStoreId:null});
 for(const locale of ['en','uz','ru-RU','../../secret',null,{},123])assert.equal(schema.safeParse({uiPreferences:{locale}}).success,false);
});
