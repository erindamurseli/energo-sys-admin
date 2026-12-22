// Creates an administrator, or gives an existing account a new password and the admin role.
//   npm run admin:create                          local database
//   npm run admin:create -- --remote <database>   online database, by its id
// The password is typed here, hidden, and only its hash leaves this program.
import { spawnSync } from 'node:child_process';
import { createInterface } from 'node:readline';
import { Writable } from 'node:stream';
import { fileURLToPath } from 'node:url';
import { fieldErrors } from '../shared/schemas.ts';
import { hashPassword } from '../shared/password.ts';
import { userCreateSchema } from '../shared/users.ts';

const path = (relative: string) => fileURLToPath(new URL(relative, import.meta.url));
const isRemote = process.argv[2] === '--remote';
const database = isRemote ? process.argv[3] : '00000000-0000-0000-0000-000000000000';
if (!database) {
  console.error('Shkruani id-në e databazës pas --remote.');
  process.exit(1);
}
const target = isRemote ? [] : ['--local', '--persist-to', process.env.LOCAL_STATE ?? path('../../energo-sys-ui/db/.wrangler/state')];

let isHidden = false;
/** The terminal shows what is typed only through this stream, so nothing appears while it is muted. */
const output = new Writable({
  write(chunk, _encoding, done) {
    if (!isHidden) process.stdout.write(chunk);
    done();
  },
});
const input = createInterface({ input: process.stdin, output, terminal: process.stdin.isTTY });
const lines = input[Symbol.asyncIterator]();
async function ask(question: string, hide = false) {
  input.setPrompt(question);
  input.prompt();
  isHidden = hide;
  const { value } = await lines.next();
  isHidden = false;
  if (hide || !process.stdin.isTTY) process.stdout.write('\n');
  return (value as string | undefined) ?? '';
}

console.log(`Administrator i ri, databaza ${isRemote ? 'ONLINE' : 'lokale'}.\n`);
const name = await ask('Emri dhe mbiemri: ');
const email = await ask('Email: ');
const password = await ask('Fjalëkalimi (të paktën 12 shenja, nuk shfaqet): ', true);
const repeated = await ask('Përsëriteni fjalëkalimin: ', true);
input.close();

const checked = userCreateSchema.safeParse({ name, email, password, role: 'admin' });
const problems = checked.success ? [] : Object.entries(fieldErrors(checked.error)).map(([field, message]) => `${field}: ${message}`);
if (password !== repeated) problems.push('Fjalëkalimet nuk përputhen.');
if (!checked.success || problems.length) {
  console.error(`\n${problems.join('\n')}\nNuk u ndryshua asgjë.`);
  process.exit(1);
}

const user = checked.data;
const batch = [
  {
    sql: `INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, 'admin')
          ON CONFLICT (email) DO UPDATE SET name = excluded.name, password_hash = excluded.password_hash, role = 'admin', is_active = 1,
            updated_at = strftime('%Y-%m-%dT%H:%M:%SZ', 'now')`,
    params: [user.name, user.email, await hashPassword(user.password)],
  },
  { sql: 'DELETE FROM sessions WHERE user_id = (SELECT id FROM users WHERE email = ?)', params: [user.email] },
];
const { status, stderr, stdout } = spawnSync(process.execPath, [path('../node_modules/cf/bin/cf'), 'd1', 'raw', database, ...target, '--batch', JSON.stringify(batch)], {
  cwd: path('..'),
  encoding: 'utf8',
});
if (status !== 0) {
  console.error(`\nNuk u ruajt:\n${stderr || stdout}`);
  process.exit(1);
}
console.log(`\nU ruajt. Tani mund të hyni në panel me ${user.email}.`);
