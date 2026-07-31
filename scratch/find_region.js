const https = require('https');

https.get('https://ip-ranges.amazonaws.com/ip-ranges.json', (res) => {
    let data = '';
    res.on('data', chunk => data += chunk);
    res.on('end', () => {
        const json = JSON.parse(data);
        const ranges = json.ipv6_prefixes || [];
        const matches = ranges.filter(r => r.ipv6_prefix.startsWith('2406:da1a'));
        console.log('Matches:', matches);
    });
}).on('error', err => console.error(err));
