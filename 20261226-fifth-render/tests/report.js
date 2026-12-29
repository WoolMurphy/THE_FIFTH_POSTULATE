// Only active in this project's local test harness. Normal gameplay has no network calls.
function submitTestResult(text,image) {
  if (location.hostname!=='127.0.0.1' || new URLSearchParams(location.search).get('report')!=='local') return;
  const request=new XMLHttpRequest();
  request.open('POST','/result',false);
  request.setRequestHeader('Content-Type','application/json');
  request.send(JSON.stringify({text,image}));
}
window.addEventListener('error',e=>submitTestResult('ERROR '+e.message+' '+(e.error?.stack ?? '')));
