const dns = require('node:dns');
const { isIP } = require('node:net');

function configureMongoDns(environment = process.env) {
  const setting = environment.MONGODB_DNS_SERVERS?.trim();
  if (!setting) return;
  if (!['development', 'test'].includes(environment.NODE_ENV)) {
    throw new Error('MONGODB_DNS_SERVERS is for development and test only.');
  }
  const servers = setting.split(',').map((address) => address.trim());
  if (servers.length > 4 || !servers.every((address) => isIP(address))) {
    throw new Error(
      'MONGODB_DNS_SERVERS must contain one to four comma-separated IP addresses.',
    );
  }
  dns.setServers(servers);
}

module.exports = configureMongoDns;
