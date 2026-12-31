// Run with two API processes against the same seeded demo DB and Redis.
const {io}=require("socket.io-client");
const assert=require("node:assert/strict");
const [a="http://localhost:4000",b="http://localhost:4001"]=process.argv.slice(2);
async function call(path,body,token) {
  const res=await fetch(a+"/api/v1/"+path,{method:body?"POST":"GET",
    headers:{"Content-Type":"application/json",...(token?{authorization:"Bearer "+token}:{})},
    body:body?JSON.stringify(body):undefined});
  assert.ok(res.ok,path+" returned "+res.status);
  return res.json();
}
(async()=>{
  const login=username=>call("auth/login",{username,password:"pass1234"});
  const [{accessToken:token},observer]=await Promise.all([login("student1"),login("student2")]);
  const event=(await call("resources?q=Spring")).data.find(e=>e.title==="Spring Career Fair");
  const socket=io(b,{auth:{token:observer.accessToken},transports:["websocket"],reconnection:false});
  let booking;
  try {
    const signal=AbortSignal.timeout(10000);
    const once=require("node:events").once;
    await once(socket,"connect",{signal});
    const received=once(socket,"seats:changed",{signal});
    booking=await call("bookings",{eventId:event.id,seats:1},token);
    const [data]=await received;
    assert.equal(data.eventId,event.id);
    assert.equal(data.seatsLeft,event.seatsLeft-1);
    console.log("Cross-instance seats:changed received",data);
  } finally {
    socket.close();
    if(booking) await call("bookings/"+booking.id+"/cancel",{},token);
  }
})().catch(err=>{console.error(err);process.exitCode=1});
