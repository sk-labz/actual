import { createRequire } from 'module';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import convict from 'convict';
import createDebug from 'debug';

const require = createRequire(import.meta.url);
const debug = createDebug('actual:config');
const debugSensitive = createDebug('actual-sensitive:config');

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const projectRoot = path.dirname(__dirname).replace(/[\\/]build$/, '');
const defaultDataDir = process.env.ACTUAL_DATA_DIR
  ? process.env.ACTUAL_DATA_DIR
  : fs.existsSync('/data')
    ? '/data'
    : projectRoot;

debug(`Project root: '${projectRoot}'`);

export const sqlDir = path.join(__dirname, 'sql');

const actualAppWebBuildPath = path.join(
  path.dirname(require.resolve('@actual-app/web/package.json')),
  'build',
);
debug(`Actual web build path: '${actualAppWebBuildPath}'`);

// Custom formats
convict.addFormat({
  name: 'tokenExpiration',
  validate(val) {
    if (val === 'never' || val === 'openid-provider') return;
    if (typeof val === 'number' && Number.isFinite(val) && val >= 0) return;

    // Handle string values that can be converted to numbers (from env vars)
    if (typeof val === 'string') {
      const numVal = Number(val);
      if (Number.isFinite(numVal) && numVal >= 0) return;
    }

    throw new Error(
      `Invalid token_expiration value: ${val}: value was "${val}"`,
    );
  },
  coerce(val) {
    if (val === 'never' || val === 'openid-provider') return val;
    if (typeof val === 'number') return val;

    // Convert string values to numbers for environment variables
    if (typeof val === 'string') {
      const numVal = Number(val);
      if (Number.isFinite(numVal) && numVal >= 0) return numVal;
    }

    return val; // Let validate() handle invalid values
  },
});

convict.addFormat({
  name: 'roleMappingRules',
  validate(val) {
    if (!Array.isArray(val)) {
      throw new Error('Role mapping rules must be an array');
    }

    for (const rule of val) {
      if (
        typeof rule !== 'object' ||
        rule === null ||
        typeof rule.group !== 'string' ||
        !rule.group ||
        !['ADMIN', 'BASIC'].includes(rule.role)
      ) {
        throw new Error(
          `Invalid role mapping rule: ${JSON.stringify(rule)}. Expected { "group": string, "role": "ADMIN" | "BASIC" }`,
        );
      }
    }
  },
  coerce(val) {
    if (typeof val === 'string') {
      try {
        return JSON.parse(val);
      } catch {
        return val; // Let validate() reject this with a clear error
      }
    }

    return val;
  },
});

// Shared sub-schema for OIDC/SAML group->role mapping. `envPrefix` is used to
// derive the environment variable names for each provider (e.g. `ACTUAL_OPENID`
// or `ACTUAL_SAML`).
function roleMappingSchema(envPrefix) {
  return {
    doc: 'Maps IdP group memberships to Actual roles.',
    enabled: {
      doc: 'Enable group->role mapping for this provider.',
      format: Boolean,
      default: false,
      env: `${envPrefix}_ROLE_MAPPING_ENABLED`,
    },
    groupsAttribute: {
      doc: 'Name of the OIDC claim / SAML attribute that carries group memberships.',
      format: String,
      default: 'groups',
      env: `${envPrefix}_ROLE_MAPPING_GROUPS_ATTRIBUTE`,
    },
    defaultRole: {
      doc: 'Role assigned when no rule matches.',
      format: ['ADMIN', 'BASIC'],
      default: 'BASIC',
      env: `${envPrefix}_ROLE_MAPPING_DEFAULT_ROLE`,
    },
    syncOnLogin: {
      doc: 'Re-evaluate the role mapping on every login (not just on first provisioning).',
      format: Boolean,
      default: true,
      env: `${envPrefix}_ROLE_MAPPING_SYNC_ON_LOGIN`,
    },
    rules: {
      doc: 'Ordered list of { group, role } mapping rules. First match wins.',
      format: 'roleMappingRules',
      default: [],
      env: `${envPrefix}_ROLE_MAPPING_RULES`,
    },
  };
}

// Main config schema
const configSchema = convict({
  env: {
    doc: 'The application environment.',
    format: ['production', 'development', 'test'],
    default: 'development',
    env: 'NODE_ENV',
  },
  mode: {
    doc: 'Application mode.',
    format: ['test', 'development'],
    default: process.env.NODE_ENV === 'test' ? 'test' : 'development',
  },
  projectRoot: {
    doc: 'Project root directory.',
    format: String,
    default: projectRoot,
  },
  dataDir: {
    doc: 'Default data directory.',
    format: String,
    default: process.env.NODE_ENV === 'test' ? projectRoot : defaultDataDir,
    env: 'ACTUAL_DATA_DIR',
  },
  port: {
    doc: 'Port to run the server on.',
    format: 'port',
    default: process.env.PORT ? process.env.PORT : 5006,
    env: 'ACTUAL_PORT',
  },
  hostname: {
    doc: 'Server hostname.',
    format: String,
    default: '::',
    env: 'ACTUAL_HOSTNAME',
  },
  serverFiles: {
    doc: 'Path to server files.',
    format: String,
    default:
      process.env.NODE_ENV === 'test'
        ? path.join(projectRoot, 'test-server-files')
        : path.join(defaultDataDir, 'server-files'),
    env: 'ACTUAL_SERVER_FILES',
  },
  userFiles: {
    doc: 'Path to user files.',
    format: String,
    default:
      process.env.NODE_ENV === 'test'
        ? path.join(projectRoot, 'test-user-files')
        : path.join(defaultDataDir, 'user-files'),
    env: 'ACTUAL_USER_FILES',
  },
  webRoot: {
    doc: 'Web root directory.',
    format: String,
    default: actualAppWebBuildPath,
    env: 'ACTUAL_WEB_ROOT',
  },
  loginMethod: {
    doc: 'Authentication method.',
    format: ['password', 'header', 'openid'],
    default: 'password',
    env: 'ACTUAL_LOGIN_METHOD',
  },
  allowedLoginMethods: {
    doc: 'Allowed authentication methods.',
    format: Array,
    default: ['password', 'header', 'openid'],
    env: 'ACTUAL_ALLOWED_LOGIN_METHODS',
  },
  trustedProxies: {
    doc: 'List of trusted proxies.',
    format: Array,
    default: [
      '10.0.0.0/8',
      '172.16.0.0/12',
      '192.168.0.0/16',
      'fc00::/7',
      '::1/128',
    ],
    env: 'ACTUAL_TRUSTED_PROXIES',
  },
  trustedAuthProxies: {
    doc: 'List of trusted auth proxies.',
    format: Array,
    default: [],
    env: 'ACTUAL_TRUSTED_AUTH_PROXIES',
  },

  https: {
    doc: 'HTTPS configuration.',

    key: {
      doc: 'HTTPS Certificate key',
      format: String,
      default: '',
      env: 'ACTUAL_HTTPS_KEY',
    },

    cert: {
      doc: 'HTTPS Certificate',
      format: String,
      default: '',
      env: 'ACTUAL_HTTPS_CERT',
    },
  },

  upload: {
    doc: 'Upload configuration.',

    fileSizeSyncLimitMB: {
      doc: 'Sync file size limit (in MB)',
      format: 'nat',
      default: 20,
      env: 'ACTUAL_UPLOAD_FILE_SYNC_SIZE_LIMIT_MB',
    },

    syncEncryptedFileSizeLimitMB: {
      doc: 'Encrypted Sync file size limit (in MB)',
      format: 'nat',
      default: 50,
      env: 'ACTUAL_UPLOAD_SYNC_ENCRYPTED_FILE_SYNC_SIZE_LIMIT_MB',
    },

    fileSizeLimitMB: {
      doc: 'General file size limit (in MB)',
      format: 'nat',
      default: 20,
      env: 'ACTUAL_UPLOAD_FILE_SIZE_LIMIT_MB',
    },
  },

  openId: {
    doc: 'OpenID authentication settings.',

    discoveryURL: {
      doc: 'OpenID Provider discovery URL.',
      format: String,
      default: '',
      env: 'ACTUAL_OPENID_DISCOVERY_URL',
    },
    issuer: {
      doc: 'OpenID issuer',

      name: {
        doc: 'Name of the provider',
        default: '',
        format: String,
        env: 'ACTUAL_OPENID_PROVIDER_NAME',
      },
      authorization_endpoint: {
        doc: 'Authorization endpoint',
        default: '',
        format: String,
        env: 'ACTUAL_OPENID_AUTHORIZATION_ENDPOINT',
      },
      token_endpoint: {
        doc: 'Token endpoint',
        default: '',
        format: String,
        env: 'ACTUAL_OPENID_TOKEN_ENDPOINT',
      },
      userinfo_endpoint: {
        doc: 'Userinfo endpoint',
        default: '',
        format: String,
        env: 'ACTUAL_OPENID_USERINFO_ENDPOINT',
      },
    },
    client_id: {
      doc: 'OpenID client ID.',
      format: String,
      default: '',
      env: 'ACTUAL_OPENID_CLIENT_ID',
    },
    client_secret: {
      doc: 'OpenID client secret.',
      format: String,
      default: '',
      env: 'ACTUAL_OPENID_CLIENT_SECRET',
    },
    server_hostname: {
      doc: 'OpenID server hostname.',
      format: String,
      default: '',
      env: 'ACTUAL_OPENID_SERVER_HOSTNAME',
    },
    authMethod: {
      doc: 'OpenID authentication method.',
      format: ['openid', 'oauth2'],
      default: 'openid',
      env: 'ACTUAL_OPENID_AUTH_METHOD',
    },
    roleMapping: roleMappingSchema('ACTUAL_OPENID'),
  },

  saml: {
    doc: 'SAML 2.0 authentication settings. Bootstraps a single SAML provider on startup; additional providers can be configured at runtime.',

    enabled: {
      doc: 'Bootstrap a SAML provider from this configuration on startup.',
      format: Boolean,
      default: false,
      env: 'ACTUAL_SAML_ENABLED',
    },
    displayName: {
      doc: 'Name shown on the login button for this provider.',
      format: String,
      default: 'SAML',
      env: 'ACTUAL_SAML_DISPLAY_NAME',
    },
    entryPoint: {
      doc: "IdP single sign-on URL (the IdP's SAML AuthnRequest endpoint).",
      format: String,
      default: '',
      env: 'ACTUAL_SAML_ENTRY_POINT',
    },
    idpIssuer: {
      doc: "IdP entity ID / issuer. When set, the IdP's <Issuer> on the response is verified against this value.",
      format: String,
      default: '',
      env: 'ACTUAL_SAML_IDP_ISSUER',
    },
    cert: {
      doc: 'IdP signing certificate (PEM-encoded X.509), used to validate SAML responses.',
      format: String,
      default: '',
      env: 'ACTUAL_SAML_CERT',
    },
    server_hostname: {
      doc: "This Actual server's own base URL. Used to derive the SP entity ID and ACS URL, and to validate post-login redirects.",
      format: String,
      default: '',
      env: 'ACTUAL_SAML_SERVER_HOSTNAME',
    },
    callbackUrl: {
      doc: 'SP Assertion Consumer Service (ACS) URL. Defaults to `<server_hostname>/saml/acs/<providerId>`.',
      format: String,
      default: '',
      env: 'ACTUAL_SAML_CALLBACK_URL',
    },
    identifierFormat: {
      doc: 'NameID format requested from the IdP.',
      format: String,
      default: '',
      env: 'ACTUAL_SAML_IDENTIFIER_FORMAT',
    },
    signatureAlgorithm: {
      doc: 'Signature algorithm used for signed AuthnRequests.',
      format: ['sha1', 'sha256', 'sha512'],
      default: 'sha256',
      env: 'ACTUAL_SAML_SIGNATURE_ALGORITHM',
    },
    wantAssertionsSigned: {
      doc: 'Require the IdP to sign SAML assertions.',
      format: Boolean,
      default: true,
      env: 'ACTUAL_SAML_WANT_ASSERTIONS_SIGNED',
    },
    roleMapping: roleMappingSchema('ACTUAL_SAML'),
  },

  scim: {
    doc: 'SCIM 2.0 provisioning (Users + Groups). Disabled by default; tokens are managed at runtime once enabled.',

    enabled: {
      doc: 'Enable the /scim/v2 provisioning endpoints.',
      format: Boolean,
      default: false,
      env: 'ACTUAL_SCIM_ENABLED',
    },
  },

  session: {
    doc: 'Session hardening options.',

    idleTimeoutMinutes: {
      doc: 'Invalidate a session after this many minutes of inactivity. 0 disables idle timeout enforcement.',
      format: 'nat',
      default: 0,
      env: 'ACTUAL_SESSION_IDLE_TIMEOUT_MINUTES',
    },
    bindToIp: {
      doc: 'Bind sessions to the IP address and User-Agent that created them.',
      format: Boolean,
      default: false,
      env: 'ACTUAL_SESSION_BIND_TO_IP',
    },
  },

  token_expiration: {
    doc: 'Token expiration time.',
    format: 'tokenExpiration',
    default: 'never',
    env: 'ACTUAL_TOKEN_EXPIRATION',
  },

  enforceOpenId: {
    doc: 'Enforce OpenID authentication.',
    format: Boolean,
    default: false,
    env: 'ACTUAL_OPENID_ENFORCE',
  },

  userCreationMode: {
    doc: 'Determines how users can be created.',
    format: ['manual', 'login'],
    default: 'manual',
    env: 'ACTUAL_USER_CREATION_MODE',
  },

  github: {
    doc: 'GitHub API configuration.',

    token: {
      doc: 'GitHub Personal Access Token for API authentication.',
      format: String,
      default: '',
      env: 'ACTUAL_GITHUB_TOKEN',
    },
  },
  corsProxy: {
    doc: 'CORS proxy configuration for frontend plugins.',

    enabled: {
      doc: 'Enable the CORS proxy endpoint.',
      format: Boolean,
      default: false,
      env: 'ACTUAL_CORS_PROXY_ENABLED',
    },
  },
});

let configPath = null;

if (process.env.ACTUAL_CONFIG_PATH) {
  debug(
    `loading config from ACTUAL_CONFIG_PATH: '${process.env.ACTUAL_CONFIG_PATH}'`,
  );
  configPath = process.env.ACTUAL_CONFIG_PATH;
} else {
  configPath = path.join(projectRoot, 'config.json');

  if (!fs.existsSync(configPath)) {
    configPath = path.join(defaultDataDir, 'config.json');
  }

  debug(`loading config from default path: '${configPath}'`);
}

if (fs.existsSync(configPath)) {
  configSchema.loadFile(configPath);
  debug(`Config loaded`);
}

debug(`Validating config`);
configSchema.validate({ allowed: 'strict' });

debug(`Project root: ${configSchema.get('projectRoot')}`);
debug(`Port: ${configSchema.get('port')}`);
debug(`Hostname: ${configSchema.get('hostname')}`);
debug(`Data directory: ${configSchema.get('dataDir')}`);
debug(`Server files: ${configSchema.get('serverFiles')}`);
debug(`User files: ${configSchema.get('userFiles')}`);
debug(`Web root: ${configSchema.get('webRoot')}`);
debug(`Login method: ${configSchema.get('loginMethod')}`);
debug(`Allowed methods: ${configSchema.get('allowedLoginMethods').join(', ')}`);
const corsProxyEnabled = configSchema.get('corsProxy.enabled');
debug(`CORS Proxy enabled: ${corsProxyEnabled}`);

const httpsKey = configSchema.get('https.key');
if (httpsKey) {
  debug(`HTTPS Key: ${'*'.repeat(httpsKey.length)}`);
  debugSensitive(`HTTPS Key: ${httpsKey}`);
}

const httpsCert = configSchema.get('https.cert');
if (httpsCert) {
  debug(`HTTPS Cert: ${'*'.repeat(httpsCert.length)}`);
  debugSensitive(`HTTPS Cert: ${httpsCert}`);
}

const githubToken = configSchema.get('github.token');
if (githubToken) {
  debug(`GitHub Token: ${'*'.repeat(Math.min(githubToken.length, 20))}`);
  debugSensitive(`GitHub Token: ${githubToken}`);
}

export { configSchema as config };
