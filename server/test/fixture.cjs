const {PGlite}=require('@electric-sql/pglite')
const {migrate}=require('../migrate.cjs')
async function fixture(options={seed:true,admin:{nombre:'Administrador de prueba',email:'admin@example.test',password:'solo-para-pruebas-123'}}){
 const pg=new PGlite(),query=async(db,sql,params)=>params===undefined&&sql.includes(';')?(await db.exec(sql)).at(-1):db.query(sql,params)
 const db={query:(sql,p)=>query(pg,sql,p),transaction:fn=>pg.transaction(tx=>fn({query:(sql,p)=>query(tx,sql,p)})),close:()=>pg.close()}
 await migrate(db,options)
 return db
}
module.exports={fixture}
