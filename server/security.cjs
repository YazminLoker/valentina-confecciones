const crypto=require('node:crypto'),{promisify}=require('node:util'),scrypt=promisify(crypto.scrypt)
const digest=value=>crypto.createHash('sha256').update(value).digest('hex')
async function hashPassword(value){if(typeof value!=='string'||value.length<8||value.length>128)throw new Error('La contraseña debe tener entre 8 y 128 caracteres.');const salt=crypto.randomBytes(16).toString('hex');return salt+':'+(await scrypt(value,salt,64)).toString('hex')}
async function verifyPassword(value,hash){if(typeof value!=='string'||value.length>128||!hash)return false;const [salt,key]=hash.split(':');const expected=Buffer.from(key||'','hex'),actual=await scrypt(value,salt,64);return expected.length===actual.length&&crypto.timingSafeEqual(expected,actual)}
function publicUser(row){const {id,nombre,email,cargo,activo,rol,_version}=row;return {id,nombre,email,cargo,activo,rol,_version}}
function error(message,status=400){return Object.assign(new Error(message),{status})}
module.exports={digest,hashPassword,verifyPassword,publicUser,error}
