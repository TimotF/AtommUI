<script setup lang="ts">
import {computed,inject,useId,watch,nextTick,ref} from 'vue';
import {VDialog} from 'vuetify/components/VDialog';
import {compactProfileKey} from '../profile.js';
import AuButton from './AuButton.vue';
import AuIcon from './AuIcon.vue';
const props=withDefaults(defineProps<{modelValue:boolean;title:string;text?:string;persistent?:boolean;maxWidth?:number;framed?:boolean;native?:boolean;closeLabel?:string;appearance?:'reference'}>(),{persistent:false,framed:false});
const emit=defineEmits<{'update:modelValue':[value:boolean]}>();
const compact=inject(compactProfileKey,()=>false),id=useId();
const reference=computed(()=>props.native&&props.framed&&props.appearance==='reference');
const maxWidth=computed(()=>props.maxWidth??(reference.value?480:420));
const classes=computed(()=>[
 'au-overlay','au-dialog-overlay',compact()?'au-profile-compact':'',reference.value?'au-dialog-reference':'',
].filter(Boolean).join(' '));
const dialog=ref<HTMLDialogElement|null>(null);
const scrollBody=ref<HTMLElement|null>(null);
function bindDialog(element:unknown){if(props.native)dialog.value=element as HTMLDialogElement|null;}
const titleId=`au-dialog-title-${id}`,textId=`au-dialog-text-${id}`;
const requestClose=()=>emit('update:modelValue',false);
function wrapTab(event:KeyboardEvent){
 const modal=dialog.value;
 if(!modal?.open||event.key!=='Tab'||event.defaultPrevented)return;
 // Browsers can add an implicit tab stop for overflowing text. Make it
 // explicit so the focus trap and the native tab order agree after resizing.
 const body=scrollBody.value;
 if(body){
  if(body.scrollHeight>body.clientHeight)body.tabIndex=0;
  else body.removeAttribute('tabindex');
 }
 const candidates=modal.querySelectorAll<HTMLElement>('a[href],button,input,select,textarea,summary,[contenteditable],[tabindex]');
 const controls=[...candidates].filter(element=>element.tabIndex>=0&&!element.matches(':disabled')&&!element.closest('[inert]')&&element.getClientRects().length&&getComputedStyle(element).visibility==='visible');
 const first=controls[0],last=controls.at(-1),active=modal.ownerDocument.activeElement;
 if(!first||(event.shiftKey?active===first:active===last)||active===modal||!modal.contains(active)){
  event.preventDefault();
  (event.shiftKey?last:first)?.focus();
 }
}
let pressedBackdrop=false;
const bindings=computed(()=>props.native?{
 class:[classes.value,'au-dialog-native'],
 style:{'--au-dialog-width':maxWidth.value+'px'},
 role:'dialog','aria-modal':true,
}:{
 modelValue:props.modelValue,persistent:props.persistent,maxWidth:maxWidth.value,
 opacity:props.framed?.7:undefined,transition:props.framed?false:undefined,contentClass:classes.value,
});
const listeners=computed(()=>props.native?{
 keydown:wrapTab,
 cancel(event:Event){event.preventDefault();if(!props.persistent)requestClose();},
 close(){if(props.modelValue&&!dialog.value?.open)requestClose();},
 pointerdown(event:PointerEvent){pressedBackdrop=event.target===dialog.value;},
 click(event:MouseEvent){if(pressedBackdrop&&event.target===dialog.value&&!props.persistent)requestClose();},
}:{'update:modelValue':(value:boolean)=>emit('update:modelValue',value)});
watch([dialog,()=>props.modelValue],([element,open])=>{
 if(!element||!props.native||element.open===open)return;
 if(open)element.showModal();
 else element.close();
},{flush:'post'});
// Also support dialogs opened without Vuetify's activator slot (for example on arrival).
let previousFocus:HTMLElement|null=null;
watch(()=>props.modelValue,(open,wasOpen)=>{
 if(open&&typeof document!=='undefined')previousFocus=document.activeElement instanceof HTMLElement?document.activeElement:null;
 else if(wasOpen)nextTick(()=>{if(!props.modelValue&&previousFocus?.isConnected)previousFocus.focus();});
},{flush:'sync',immediate:true});
</script>
<template>
 <component :is="native?'dialog':VDialog" :ref="bindDialog" v-bind="bindings" :aria-labelledby="titleId" :aria-describedby="text?textId:undefined" v-on="listeners">
  <section v-if="framed&&(!native||modelValue)" class="au-dialog-card au-dialog-card-framed">
   <header class="au-dialog-header"><h2 :id="titleId">{{title}}</h2><AuIcon class="au-dialog-info" :size="20" path="M8 1a7 7 0 1 0 0 14A7 7 0 0 0 8 1Zm0 6v5m0-8v.2" /><AuButton v-if="closeLabel" class="au-dialog-close" icon :aria-label="closeLabel" @click="requestClose"><AuIcon path="m4 4 8 8M12 4l-8 8" /></AuButton></header>
   <div v-if="!native||text||$slots.default" ref="scrollBody" class="au-dialog-body"><p v-if="text" :id="textId">{{text}}</p><slot /></div>
   <footer v-if="$slots.actions" class="au-dialog-actions"><slot name="actions" /></footer>
  </section>
  <section v-else-if="!framed&&(!native||modelValue)" class="au-dialog-card">
   <h2 :id="titleId">{{title}}</h2>
   <p v-if="text" :id="textId">{{text}}</p>
   <slot />
   <footer v-if="$slots.actions" class="au-dialog-actions"><slot name="actions" /></footer>
  </section>
 </component>
</template>

<style>
.au-overlay.au-dialog-overlay.au-dialog-native { background:var(--color-bg-default); color:var(--color-text-primary); width:var(--au-dialog-width,480px); max-width:calc(100% - 32px); max-height:calc(100dvh - 32px); padding:0; border:0; border-radius:12px; box-shadow:0 12px 40px rgb(11 11 13 / .18); overflow:hidden; }
.au-overlay.au-dialog-overlay.au-dialog-native.au-dialog-reference { box-shadow:0 40px 80px rgb(11 11 13 / .06),0 2px 8px rgb(11 11 13 / .06); }
.au-dialog-native.au-dialog-reference .au-dialog-body { padding:12px 24px; }
.au-overlay.au-dialog-native.au-dialog-reference > .au-dialog-card { box-shadow:none; }
.au-dialog-native::backdrop { background:rgb(0 0 0 / .7); }
.au-dialog-native > .au-dialog-card { border:0; border-radius:inherit; box-shadow:none; max-height:calc(100dvh - 32px); }
.au-dialog-native .au-dialog-body { overscroll-behavior:contain; }
.au-dialog-native .au-dialog-card-framed > .au-dialog-header + .au-dialog-actions { border-top:0; }

.au-overlay.au-dialog-overlay .au-dialog-card.au-dialog-card-framed { display:flex; flex-direction:column; padding:0; max-height:calc(100dvh - 48px); overflow:hidden; }
.au-dialog-header { display:flex; flex:none; align-items:center; gap:8px; padding:16px 24px; border-bottom:1px solid var(--color-stroke-divider); }
.au-dialog-header h2 { min-width:0; margin:0; font:600 16px/24px var(--au-font); overflow-wrap:anywhere; }
.au-dialog-info { flex:none; color:var(--color-text-tertiary); }
.au-dialog-header .au-dialog-close { flex:none; margin-inline-start:auto; width:24px; min-width:24px; height:24px; }
.au-dialog-body { flex:1 1 auto; min-height:0; overflow:auto; padding:16px 24px; scrollbar-width:thin; }
.au-dialog-body > p { margin:0; color:var(--color-text-secondary); }
.au-dialog-card-framed > .au-dialog-actions { flex:none; margin:0; padding:16px 24px; border-top:1px solid var(--color-stroke-divider); }
.au-overlay.au-dialog-native .au-dialog-card.au-dialog-card-framed { max-height:calc(100dvh - 32px); }
@media (pointer:coarse) { .au-dialog-header .au-dialog-close { width:44px; min-width:44px; height:44px; } }
</style>
