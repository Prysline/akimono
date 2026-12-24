/** The parcel rule is compared with Perl in r4-dwarf-delivery-source and
 * played through in platform/e-owner-dwarf.mjs; here the command, the file and
 * the one change another shop may see. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {OWNER_DWARF_KIND as kind,OWNER_DWARF_SOURCE as source,isOwnerDwarfCommand,projectOwnerDwarf,projectOwnerDwarfFiles} from '../src/original-r4-owner-dwarf.mjs';
import {isReviewedMultiOwnerActionCommand,ownerActionKeepsPeer,ownerActionRenewsLog} from '../src/original-r4-owner-actions.mjs';
import {validateStreetLocalFileState} from '../src/r4-reviewed-request-publication.mjs';
const parcel={kind:'new',toId:101,itemId:31,count:2,price:400,unit:false,notice:false},command={kind,expectedRevision:7,shopId:100,parcel},clocked={...command,observedAtSeconds:150},receive={...clocked,parcel:{kind:'receive',numbers:[1]}};
test('a parcel command names goods or numbered parcels only',()=>{
 for(const c of [command,clocked,receive,{...command,parcel:{...parcel,count:0}}])assert.equal(isOwnerDwarfCommand(c),true);
 for(const bad of [null,{...command,shopId:1},{...command,parcel:{...parcel,notice:true}},{...command,parcel:{...parcel,toId:99}},{...command,parcel:{...parcel,from:101}},{...command,parcel:{kind:'receive',numbers:[]}},{...command,parcel:{kind:'receive',numbers:[1,1]}},{...clocked,observedAtSeconds:-1}])assert.equal(isOwnerDwarfCommand(bad),false);
 assert.equal(isReviewedMultiOwnerActionCommand(clocked,{reviewedOwnerActions:[kind]}),true);assert.equal(ownerActionRenewsLog(kind),false);
 assert.throws(()=>projectOwnerDwarf({reviewed:{},world:{},command}),RangeError);
});
test('only a paid parcel changes its sender, and only by the payment',()=>{
 const before={id:101,money:10,saletoday:5,point:1,item:[1]},after={...before,money:410,saletoday:405,point:9};
 assert.equal(ownerActionKeepsPeer({command:receive,before,after}),true);assert.equal(ownerActionKeepsPeer({command:clocked,before,after:{...before}}),true);
 for(const [c,x] of [[clocked,after],[{kind:'edit-owner-profile'},after],[receive,{...after,saletoday:404}],[receive,{...before,money:0,saletoday:-5}],[receive,{...after,item:[2]}],[receive,{...after,lastlogin:1}]])assert.equal(ownerActionKeepsPeer({command:c,before,after:x}),false);
});
test('a street keeps parcels between its own shops',()=>{
 const files={'bride.cgi':{status:'absent'},'request.cgi':{status:'absent'}},bytes='1,150,100,101,31,2,400,1,\n',next=projectOwnerDwarfFiles({files,receipt:{source,dwarfBytes:bytes},nowSeconds:150});
 assert.deepEqual(next,{...files,'dwarf.cgi':{status:'present',bytes,mtime:150}});assert.equal(validateStreetLocalFileState(next,'board'),next);assert.throws(()=>validateStreetLocalFileState(next,true),RangeError);
 for(const bad of ['1,150,1,101,31,2,400,1,\n','1,150,100,101,31,2,400,4,\n','1,150,100,101,31,2,400,1,7\n','x\n'])assert.throws(()=>validateStreetLocalFileState({...files,'dwarf.cgi':{status:'present',bytes:bad,mtime:150}},'board'),RangeError);
 assert.throws(()=>projectOwnerDwarfFiles({files,receipt:{source:'other',dwarfBytes:bytes},nowSeconds:150}),RangeError);
});
