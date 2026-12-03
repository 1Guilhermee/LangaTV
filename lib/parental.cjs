const crypto=require('node:crypto'),{promisify}=require('node:util'),derive=promisify(crypto.pbkdf2);
async function create(password){if(typeof password!=='string'||password.trim().length<4||password.length>64)throw Error('Use uma senha de 4 a 64 caracteres.');const salt=crypto.randomBytes(16).toString('hex');return{salt,hash:(await derive(password,salt,120000,32,'sha256')).toString('hex')};}
async function verify(password,record){if(!record||typeof password!=='string'||password.length>64)return false;const hash=await derive(password,record.salt,120000,32,'sha256'),expected=Buffer.from(record.hash,'hex');return hash.length===expected.length&&crypto.timingSafeEqual(hash,expected);}
module.exports={create,verify};
