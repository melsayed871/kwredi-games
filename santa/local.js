// Loaded before vision.js. From version 1.0 the MediaPipe web library reports
// usage metrics to Google by default. The game promises that nothing about the
// camera leaves the device, so those reports are answered here and never sent.
// Model and WASM downloads pass through unchanged.
'use strict';
(()=>{
  const send=self.fetch.bind(self);
  self.fetch=(input,init)=>{
    let host='';
    try{host=new URL(input?.url||input,self.location.href).hostname;}catch{}
    return host==='odml.pa.googleapis.com'?Promise.resolve(new Response(null,{status:204})):send(input,init);
  };
})();
