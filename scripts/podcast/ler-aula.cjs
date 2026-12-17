const fs=require('fs');
const nums=process.argv.slice(2);
for(const n of nums){const a=JSON.parse(fs.readFileSync('public/conteudo/legislacao-transito/aula-'+n+'.json','utf8'));
console.log('=== AULA',n,a.titulo);
a.blocos.forEach((b,i)=>{console.log('['+(i+1)+'] '+b.titulo+' ('+b.incidencia+') | '+b.lei.artigo);console.log(' R: '+b.resumo.join(' | '));console.log(' M: '+b.macete);console.log(' P: '+b.pegadinhas.join(' | '))})}
