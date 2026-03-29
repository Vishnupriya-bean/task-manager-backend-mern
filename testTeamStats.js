import 'dotenv/config';

const BASE_URL = 'http://localhost:8800';

async function test() {
    try {
        console.log('Logging in...');
        const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                email: 'admin@gmail.com',
                password: 'admin123'
            }),
        });

        if (!loginRes.ok) {
            const body = await loginRes.text();
            console.log('Login response:', loginRes.status, body);
            return;
        }

        const loginData = await loginRes.json();
        const token = loginData.token;
        console.log('✓ Login successful, token:', token.slice(0, 20) + '...');

        console.log('\nCalling /api/users/stats...');
        const statsRes = await fetch(`${BASE_URL}/api/users/stats`, {
            method: 'GET',
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            },
        });

        console.log('Response status:', statsRes.status);
        const statsData = await statsRes.json();
        console.log('Stats response:', JSON.stringify(statsData, null, 2));

    } catch (err) {
        console.error('Error:', err.message);
    }
}

test();
