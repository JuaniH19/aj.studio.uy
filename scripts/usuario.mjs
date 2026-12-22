/**
 * Crea o cambia la contraseña de una cuenta del panel.
 *   npm run usuario -- andrea "Andrea" "contraseña-larga"            (base local)
 *   npm run usuario -- andrea "Andrea" "contraseña-larga" --remote   (base publicada)
 *   npm run usuario -- andrea "Andrea" "contraseña-larga" --sql      (solo imprime el SQL, para pegarlo
 *                                                                     en Cloudflare → D1 → aj-reservas → Console)
 */
import { execFileSync } from 'node:child_process';
import { webcrypto as crypto } from 'node:crypto';
import { writeFileSync, unlinkSync, mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const [usuario, nombre, clave, destino = '--local'] = process.argv.slice(2);
if (!usuario || !nombre || !clave) {
  console.error('Uso: npm run usuario -- <usuario> "<Nombre>" "<contraseña>" [--remote | --sql]');
  process.exit(1);
}
if (!/^[a-z0-9._-]{3,40}$/.test(usuario)) { console.error('Usuario: 3 a 40 letras minúsculas, números, punto o guion.'); process.exit(1); }
if (clave.length < 10) { console.error('La contraseña tiene que tener al menos 10 caracteres.'); process.exit(1); }

const ITER = 100000;
const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
const sal = crypto.getRandomValues(new Uint8Array(16));
const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
const hash = hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: ITER }, key, 256));
const q = s => `'${String(s).replace(/'/g, "''")}'`;
const sql = `INSERT INTO usuarios (usuario, nombre, hash, sal, iter) VALUES (${q(usuario)}, ${q(nombre)}, ${q(hash)}, ${q(hex(sal))}, ${ITER})
ON CONFLICT(usuario) DO UPDATE SET nombre = excluded.nombre, hash = excluded.hash, sal = excluded.sal, iter = excluded.iter;
DELETE FROM sesiones WHERE usuario = ${q(usuario)};`;

if (destino === '--sql') {
  // La contraseña no aparece: solo su hash. Pegar las dos sentencias en la consola de D1.
  console.log(sql.replace(/\n(?=ON CONFLICT)/, ' '));
  process.exit(0);
}

// Por archivo, para que la contraseña no quede en el historial de comandos
const dir = mkdtempSync(join(tmpdir(), 'aj-'));
const archivo = join(dir, 'usuario.sql');
writeFileSync(archivo, sql);
try {
  execFileSync('npx', ['wrangler', 'd1', 'execute', 'aj-reservas', destino, '--file', archivo], { stdio: 'inherit', shell: process.platform === 'win32' });
  console.log(`Listo: cuenta "${usuario}" (${destino === '--remote' ? 'publicada' : 'local'}).`);
} finally {
  unlinkSync(archivo);
}
