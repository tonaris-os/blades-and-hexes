if(window.isSecureContext && 'serviceWorker' in navigator){
  navigator.serviceWorker.register('/service-worker.js').catch(error=>{
    console.warn('刃與咒的網頁 App 快取無法啟用。',error);
  });
}
