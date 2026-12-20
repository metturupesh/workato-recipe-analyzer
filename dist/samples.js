/* Illustrative, synthetic review fixtures only. These are not deployable recipes. */
(function (root) {
  'use strict';
  const pill = (provider, field) => `#{_dp('${JSON.stringify({pill_type:'output',provider,line:'order',path:[field]})}')}`;
  const property = key => `#{_dp('${JSON.stringify({pill_type:'property',path:[key]})}')}`;
  function sample(revised) {
    const request = {
      keyword:'action', provider:'rest', name:revised?'send_order_batch':'send_to_warehouse',
      input: {
        method:'POST',
        url:revised ? property('warehouse_url') : 'https://warehouse.example.com/order',
        headers:revised ? {} : {Authorization:'EXAMPLE_ONLY_NOT_A_REAL_CREDENTIAL'},
        body: {order_id:pill('shopify','id'), items:revised?pill('shopify','line_items'):pill('foreach','item')}
      }
    };
    const update = {keyword:'action',provider:'shopify',name:'update_order_status',
      input:{order_id:pill('shopify','id'),status:'processing'}};
    const recovery = {keyword:'catch',provider:null,as:'order_error',input:{max_retry_count:'0'},
      block:[{keyword:'action',provider:'slack',name:'notify_operations',
        input:{channel:revised?property('ops_channel'):'#sample-ops',text:'An order needs review.'}}]};
    const check = {keyword:'try',block:revised?[request,update,recovery]:[
      {keyword:'foreach',input:{list:pill('shopify','line_items')},block:[request]},recovery
    ]};
    const code = {keyword:'trigger',provider:'shopify',name:'new_paid_order',as:'order',input:{},
      block:[{keyword:'action',provider:'salesforce',name:'find_customer',input:{email:pill('shopify','email')}}, check]};
    if (!revised) code.block.push(update);
    let n=0;
    function numberSteps(step) {
      step.number = n++;
      step.uuid='demo-step-'+step.number;
      (step.block||[]).forEach(numberSteps);
    }
    numberSteps(code);
    return {name:revised?'Order fulfillment (revised)':'Order fulfillment',code};
  }
  const examples = {original:sample(false),revised:sample(true)};
  if (typeof module==='object' && module.exports) module.exports=examples;
  else root.RecipeExamples=examples;
})(globalThis);
