const fs = require('fs/promises');
const path = require('path');
const { randomUUID } = require('crypto');

class StorageError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

function parseRecords(text) {
  const records = JSON.parse(text);
  if (!Array.isArray(records) || records.some(record =>
    !record || typeof record.id !== 'string' || typeof record.location !== 'string')) {
    throw new Error('Invalid observation data');
  }
  return records;
}

function serialize(records) {
  return JSON.stringify(records, null, 2) + '\n';
}

function localStorage(file) {
  return {
    async read() {
      return { records: parseRecords(await fs.readFile(file, 'utf8')) };
    },
    async write(records) {
      const temporary = `${file}.${randomUUID()}.tmp`;
      try {
        await fs.writeFile(temporary, serialize(records), { flag: 'wx' });
        await fs.rename(temporary, file);
      } catch (error) {
        await fs.rm(temporary, { force: true }).catch(() => {});
        throw error;
      }
      return true;
    }
  };
}

function githubStorage(env) {
  const keys = ['GITHUB_TOKEN', 'GITHUB_OWNER', 'GITHUB_REPO', 'GITHUB_BRANCH', 'GITHUB_FILE_PATH'];
  const missing = keys.filter(key => !env[key]?.trim());
  if (missing.length) {
    throw new StorageError(503, `GitHub storage is missing configuration: ${missing.join(', ')}`);
  }

  const owner = encodeURIComponent(env.GITHUB_OWNER.trim());
  const repo = encodeURIComponent(env.GITHUB_REPO.trim());
  const branch = env.GITHUB_BRANCH.trim();
  const file = env.GITHUB_FILE_PATH.trim().split('/');
  if (file.some(segment => !segment || segment === '.' || segment === '..')) {
    throw new StorageError(503, 'GitHub storage file path must be relative to the repository');
  }
  const url = `https://api.github.com/repos/${owner}/${repo}/contents/${file.map(encodeURIComponent).join('/')}`;
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${env.GITHUB_TOKEN.trim()}`,
    'X-GitHub-Api-Version': '2022-11-28'
  };

  async function request(target, options) {
    try {
      const response = await fetch(target, {
        ...options, headers: { ...headers, ...options.headers }, redirect: 'error', signal: AbortSignal.timeout(8000)
      });
      const body = await response.json().catch(() => null);
      return { response, body };
    } catch {
      throw new StorageError(503, 'Could not connect to GitHub storage. Try again shortly.');
    }
  }

  function checkResponse(response, body) {
    if (response.ok) return;
    const { status } = response;
    const detail = typeof body?.message === 'string' ? body.message : '';
    if (status === 429 || (status === 403 &&
      (response.headers.get('x-ratelimit-remaining') === '0' ||
       response.headers.has('retry-after') || /rate limit/i.test(detail)))) {
      throw new StorageError(503, 'GitHub storage rate limit reached. Try again later.');
    }
    if (status === 401) {
      throw new StorageError(503, 'GitHub storage credentials were rejected. Check whether the token is valid or expired.');
    }
    if (status === 403) {
      throw new StorageError(503, 'GitHub storage access denied. Check token permissions and branch rules.');
    }
    if (status === 404) {
      throw new StorageError(503, 'GitHub storage file or branch was not found. Check the repository, path and token access.');
    }
    throw new StorageError(502, 'GitHub storage could not complete the operation.');
  }

  return {
    async read() {
      const { response, body } = await request(`${url}?ref=${encodeURIComponent(branch)}`, { cache: 'no-store' });
      checkResponse(response, body);
      try {
        if (body?.type !== 'file' || body.encoding !== 'base64' ||
          typeof body.content !== 'string' || !body.sha) {
          throw new Error('Unexpected Contents API response');
        }
        const text = Buffer.from(body.content, 'base64').toString('utf8');
        return { records: parseRecords(text), sha: body.sha };
      } catch {
        throw new StorageError(502, 'GitHub storage does not contain a readable JSON observation file.');
      }
    },
    async write(records, sha, message) {
      const { response, body } = await request(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message, sha, branch, content: Buffer.from(serialize(records)).toString('base64')
        })
      });
      const detail = typeof body?.message === 'string' ? body.message : '';
      if (response.status === 409 ||
        (response.status === 422 && /sha.*(?:match|stale)|(?:match|stale).*sha/i.test(detail))) {
        return false;
      }
      checkResponse(response, body);
      return true;
    }
  };
}

function createStorage(env = process.env) {
  const mode = env.STORAGE_MODE?.trim() || 'local';
  const file = path.resolve(env.WEATHER_DATA_FILE || path.join(__dirname, '../data/weather.json'));
  let queue = Promise.resolve();

  function backend() {
    if (mode === 'local') return localStorage(file);
    if (mode === 'github') return githubStorage(env);
    throw new StorageError(503, 'STORAGE_MODE must be local or github');
  }

  return {
    async read() {
      return (await backend().read()).records;
    },
    mutate(message, change) {
      const operation = queue.then(async () => {
        const store = backend();
        for (let attempt = 0; attempt < 3; attempt++) {
          const { records, sha } = await store.read();
          const result = change(records);
          if (result === null) return null;
          if (await store.write(records, sha, message)) return result;
        }
        throw new StorageError(409, 'Weather records changed concurrently. Try the operation again.');
      });
      queue = operation.catch(() => {});
      return operation;
    }
  };
}

module.exports = { createStorage, StorageError };
