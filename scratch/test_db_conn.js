const { Client } = require('pg');

async function testConn(label, host, port, user) {
    const client = new Client({
        host, port,
        database: 'postgres',
        user,
        password: 'W0nIVqwGhtOkvnop',
        ssl: { rejectUnauthorized: false },
        connectionTimeoutMillis: 5000
    });
    try {
        await client.connect();
        const res = await client.query('SELECT current_database(), inet_server_addr() as addr');
        console.log(`✅ [${label}] SUCCESS → db=${res.rows[0].current_database}, addr=${res.rows[0].addr}`);
        await client.end();
        return true;
    } catch (e) {
        console.log(`❌ [${label}] FAILED: ${e.message}`);
        return false;
    }
}

async function run() {
    const nodes = ['aws-0', 'aws-1', 'aws-2', 'aws-3'];
    const regions = ['ap-south-1', 'ap-southeast-1'];

    for (const node of nodes) {
        for (const region of regions) {
            const host = `${node}-${region}.pooler.supabase.com`;
            console.log(`Trying ${host}...`);
            const ok = await testConn(`Pooler ${host}:5432`, host, 5432, 'postgres.dunrkddkvjlkctlxpmpr');
            if (ok) return;
            const ok2 = await testConn(`Pooler ${host}:6543`, host, 6543, 'postgres.dunrkddkvjlkctlxpmpr');
            if (ok2) return;
        }
    }
}

run();
