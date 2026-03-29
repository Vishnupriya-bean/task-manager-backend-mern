import 'dotenv/config';

const base = 'http://localhost:8800';

async function run() {
    const loginResp = await fetch(`${base}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: '123456@gmail.com', password: '123456' }),
    });
    if (!loginResp.ok) {
        const body = await loginResp.text();
        throw new Error(`Login failed ${loginResp.status}: ${body}`);
    }
    const login = await loginResp.json();
    const token = login.token;
    console.log('token', token && token.slice(0, 20) + '...');
    const headers = { Authorization: `Bearer ${token}` };

    const userTasksDebug = await fetch(`${base}/api/tasks/debug/user-status`, { headers });
    const debugData = await userTasksDebug.json();
    console.log('debug tasks:', JSON.stringify(debugData, null, 2));

    const usersResp = await fetch(`${base}/api/users`, { headers });
    const usersData = await usersResp.json();
    console.log('users with task counts:', JSON.stringify(usersData, null, 2));
}

run().catch(err => { console.error(err); process.exit(1); });