// ============================================
// LabDevGaMo - Firebase & Supabase Initialization
// ============================================

// Firebase Configuration
const firebaseConfig = {
    apiKey: "AIzaSyC-SXWX-o4GKJiF5YCDDB1LevZ7EYvj2h0",
    authDomain: "labdevgamo.firebaseapp.com",
    databaseURL: "https://labdevgamo-default-rtdb.firebaseio.com",
    projectId: "labdevgamo",
    storageBucket: "labdevgamo.firebasestorage.app",
    messagingSenderId: "1002623078312",
    appId: "1:1002623078312:web:f71924b70bd4521685979d"
};

// Supabase Configuration
const SUPABASE_URL = "https://uorponplsmzdiewykrzv.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InVvcnBvbnBsc216ZGlld3lrcnp2Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NzM5OTM4OTQsImV4cCI6MjA4OTU2OTg5NH0.CNeve9G0BpBKcQEIpFJcrMX0GI61zyESt5AfrBY3oRg";
const SUPABASE_THUMBNAIL_BUCKET = 'project-thumbnails';
const SUPABASE_PRODUCT_BUCKET = 'project-files';
const ALLOWED_CATEGORIES = ['App', 'Tool', 'Games', 'Web', 'Software', 'Open-Source'];
const CATEGORY_FALLBACKS = ['App', 'Tool', 'Games', 'Game', 'Web', 'Web-Tools', 'Web-Tool', 'Open-Source', 'OpenSource', 'Software', 'app', 'tool', 'games', 'game', 'web', 'web-tools', 'web-tool', 'open-source', 'opensource', 'software'];

// Only users in this list can access portal-admin.
const ADMIN_EMAILS = [
    'vinhlephu.vinhlephu@gmail.com'
];

// Initialize Firebase
let firebaseApp = null;
let firebaseAuth = null;
let firebaseAnalytics = null;

if (typeof firebase !== 'undefined') {
    firebaseApp = firebase.initializeApp(firebaseConfig);
    firebaseAuth = firebase.auth();

    // Initialize Analytics if available
    if (firebase.analytics) {
        firebaseAnalytics = firebase.analytics();
    }
}

// Initialize Supabase Client
let supabaseClient = null;

if (typeof supabase !== 'undefined') {
    supabaseClient = supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
}

// Export utilities for other modules
const LabDevGaMo = {
    // Firebase utilities
    auth: firebaseAuth,
    analytics: firebaseAnalytics,

    // Supabase utilities
    db: supabaseClient,

// Fetch all projects from Supabase
    async getProjects(category = null, searchQuery = null) {
        if (!supabaseClient) {
            console.error('Supabase client not initialized');
            return [];
        }

        let query = supabaseClient
            .from('projects')
            .select('*')
            .order('created_at', { ascending: false });

        // Filter by category if specified
        if (category && category !== 'All') {
            // Canonical categories in UI: App, Tool, Games, Web, Open-Source
            // Keep compatibility with old stored values: Software, Games, Web-Tools, OpenSource
            const categoryMap = {
                App: ['App'],
                Software: ['Software'],
                Tool: ['Tool'],
                Game: ['Game', 'Games'],
                Games: ['Game', 'Games'],
                Web: ['Web', 'Web-Tools'],
                'Web-Tools': ['Web', 'Web-Tools'],
                'Open-Source': ['Open-Source', 'OpenSource']
            };

            const mapped = categoryMap[category];
            if (mapped) {
                query = query.in('category', mapped);
            } else {
                query = query.eq('category', category);
            }
        }

        // Search by title or tech_stack if query exists
        if (searchQuery && searchQuery.trim() !== '') {
            const searchTerm = searchQuery.trim();
            query = query.or(`title.ilike.%${searchTerm}%,tech_stack.cs.{${searchTerm}}`);
        }

        const { data, error } = await query;

        if (error) {
            console.error('Error fetching projects:', error);
            return [];
        }

        return data || [];
    },

    // Fetch single project by ID
    async getProjectById(id) {
        if (!supabaseClient) {
            console.error('Supabase client not initialized');
            return null;
        }

        const { data, error } = await supabaseClient
            .from('projects')
            .select('*')
            .eq('id', id)
            .single();

        if (error) {
            console.error('Error fetching project:', error);
            return null;
        }

        return data;
    },

    // Increment download counter
    async incrementDownload(id) {
        if (!supabaseClient) {
            console.error('Supabase client not initialized');
            return false;
        }

        const { error } = await supabaseClient.rpc('increment_download', { project_id: id });

        if (error) {
            console.error('Error incrementing download:', error);
            return false;
        }

        return true;
    },

    // CRUD Operations for Admin
    async createProject(projectData) {
        if (!supabaseClient) return { success: false, error: 'Supabase not initialized' };

        const normalizedData = sanitizeProjectPayload(projectData);

        const { data, error } = await executeProjectMutationWithRetries(
            (payload) => supabaseClient
                .from('projects')
                .insert([payload])
                .select(),
            normalizedData
        );

        if (error) return mapSupabaseError(error);
        return { success: true, data: data[0] };
    },

    async updateProject(id, projectData) {
        if (!supabaseClient) return { success: false, error: 'Supabase not initialized' };

        const normalizedData = sanitizeProjectPayload(projectData);

        const { data, error } = await executeProjectMutationWithRetries(
            (payload) => supabaseClient
                .from('projects')
                .update(payload)
                .eq('id', id)
                .select(),
            normalizedData
        );

        if (error) return mapSupabaseError(error);
        return { success: true, data: data[0] };
    },

    async uploadThumbnail(file) {
        if (!supabaseClient) return { success: false, error: 'Supabase not initialized' };
        if (!file) return { success: false, error: 'No file selected' };

        const safeName = (file.name || 'thumb').replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = `thumb-${Date.now()}-${safeName}`;

        const { error: uploadError } = await supabaseClient
            .storage
            .from(SUPABASE_THUMBNAIL_BUCKET)
            .upload(filePath, file, {
                cacheControl: '3600',
                upsert: false
            });

        if (uploadError) {
            return {
                success: false,
                error: `Upload failed: ${uploadError.message}. Create public bucket '${SUPABASE_THUMBNAIL_BUCKET}' in Supabase Storage first.`
            };
        }

        const { data } = supabaseClient
            .storage
            .from(SUPABASE_THUMBNAIL_BUCKET)
            .getPublicUrl(filePath);

        return { success: true, url: data.publicUrl };
    },

    async uploadProductFile(file) {
        if (!supabaseClient) return { success: false, error: 'Supabase not initialized' };
        if (!file) return { success: false, error: 'No file selected' };

        const safeName = (file.name || 'product-file').replace(/[^a-zA-Z0-9._-]/g, '_');
        const filePath = `file-${Date.now()}-${safeName}`;

        const { error: uploadError } = await supabaseClient
            .storage
            .from(SUPABASE_PRODUCT_BUCKET)
            .upload(filePath, file, {
                cacheControl: '3600',
                upsert: false
            });

        if (uploadError) {
            return {
                success: false,
                error: `Upload failed: ${uploadError.message}. Create public bucket '${SUPABASE_PRODUCT_BUCKET}' in Supabase Storage first.`
            };
        }

        const { data } = supabaseClient
            .storage
            .from(SUPABASE_PRODUCT_BUCKET)
            .getPublicUrl(filePath);

        return { success: true, url: data.publicUrl, fileName: safeName };
    },

    async deleteProject(id) {
        if (!supabaseClient) return { success: false, error: 'Supabase not initialized' };

        const { error } = await supabaseClient
            .from('projects')
            .delete()
            .eq('id', id);

        if (error) return mapSupabaseError(error);
        return { success: true };
    },

    async checkProjectWriteAccess() {
        if (!supabaseClient) return { success: false, error: 'Supabase not initialized' };

        const testPayload = {
            title: '__permission_test__',
            category: 'App',
            description: null,
            tech_stack: []
        };

        const { data, error } = await executeProjectMutationWithRetries(
            (payload) => supabaseClient
                .from('projects')
                .insert([payload])
                .select('id')
                .limit(1),
            testPayload
        );

        if (error) {
            return mapSupabaseError(error);
        }

        const insertedId = data && data[0] ? data[0].id : null;
        if (insertedId) {
            await supabaseClient.from('projects').delete().eq('id', insertedId);
        }

        return { success: true };
    },

    // Firebase Auth helpers
    async signIn(email, password) {
        if (!firebaseAuth) return { success: false, error: 'Firebase Auth not initialized' };

        try {
            const userCredential = await firebaseAuth.signInWithEmailAndPassword(email, password);
            return { success: true, user: userCredential.user };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },

    async signUp(email, password) {
        if (!firebaseAuth) return { success: false, error: 'Firebase Auth not initialized' };

        try {
            const userCredential = await firebaseAuth.createUserWithEmailAndPassword(email, password);
            return { success: true, user: userCredential.user };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },

    async signOut() {
        if (!firebaseAuth) return { success: false, error: 'Firebase Auth not initialized' };

        try {
            await firebaseAuth.signOut();
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    },

    getCurrentUser() {
        return firebaseAuth ? firebaseAuth.currentUser : null;
    },

    onAuthStateChanged(callback) {
        if (firebaseAuth) {
            return firebaseAuth.onAuthStateChanged(callback);
        }
        return null;
    },

    isAdminUser(user) {
        if (!user || !user.email) return false;
        return ADMIN_EMAILS.includes(String(user.email).toLowerCase());
    },

};

// Make it globally available
window.LabDevGaMo = LabDevGaMo;

console.log('LabDevGaMo initialized successfully!');

function sanitizeProjectPayload(projectData) {
    const normalizedCategory = normalizeCategory(projectData.category);
    const normalizedThumbnail = toNullableString(projectData.thumbnail);
    const normalizedDemo = toNullableString(projectData.demo_link);
    const normalizedDownload = toNullableString(projectData.download);
    const normalizedGithub = toNullableString(projectData.github_link);

    const payload = {
        title: toCleanString(projectData.title),
        category: normalizedCategory,
        description: toNullableString(projectData.description),
        thumbnail: normalizedThumbnail,
        thumbnail_url: normalizedThumbnail,
        image_url: normalizedThumbnail,
        demo_link: normalizedDemo,
        demo_url: normalizedDemo,
        download: normalizedDownload,
        download_link: normalizedDownload,
        download_url: normalizedGithub,
        source_link: normalizedGithub,
        github_link: normalizedGithub,
        tech_stack: Array.isArray(projectData.tech_stack) ? projectData.tech_stack : []
    };

    return payload;
}

async function runProjectMutationWithSchemaRetry(mutationFn, initialPayload) {
    const payload = { ...initialPayload };

    for (let i = 0; i < 20; i++) {
        const result = await mutationFn(payload);
        if (!result.error) return result;

        const missingColumn = extractMissingColumnName(result.error.message);
        if (!missingColumn || !(missingColumn in payload)) {
            return result;
        }

        delete payload[missingColumn];
    }

    return mutationFn(payload);
}

function extractMissingColumnName(errorMessage) {
    if (!errorMessage) return null;
    const match = String(errorMessage).match(/Could not find the '([^']+)' column/i);
    return match ? match[1] : null;
}

function toCleanString(value) {
    return String(value || '').trim();
}

function toNullableString(value) {
    const text = String(value || '').trim();
    return text === '' ? null : text;
}

function normalizeCategory(value) {
    const raw = toCleanString(value);
    if (!raw) return 'App';

    if (ALLOWED_CATEGORIES.includes(raw)) {
        return raw;
    }

    const normalized = raw.toLowerCase();
    const aliases = {
        game: 'Games',
        games: 'Games',
        tool: 'Tool',
        'web-tool': 'Web',
        'web-tools': 'Web',
        web: 'Web',
        software: 'Software',
        app: 'App',
        'open-source': 'Open-Source',
        opensource: 'Open-Source'
    };

    return aliases[normalized] || raw;
}

async function safeParseJson(response) {
    try {
        return await response.json();
    } catch (error) {
        return null;
    }
}

async function executeProjectMutationWithRetries(mutationFn, initialPayload) {
    const basePayload = { ...initialPayload };

    // Only retry for schema/column issues, NOT for category issues
    // This prevents unwanted category changes
    let result = await runProjectMutationWithSchemaRetry(mutationFn, basePayload);

    // Return immediately - don't try to change category automatically
    // Let the user fix category issues manually
    return result;
}

function buildCategoryCandidates(originalCategory) {
    const raw = toCleanString(originalCategory);
    const candidates = [
        raw,
        normalizeCategory(raw),
        ...ALLOWED_CATEGORIES,
        ...CATEGORY_FALLBACKS
    ].filter(Boolean);

    return [...new Set(candidates)];
}

function isCategoryCheckError(message) {
    return /projects_category_check|check constraint/i.test(String(message || ''));
}

function mapSupabaseError(error) {
    const message = (error && error.message) ? String(error.message) : 'Unknown error';

    if (isCategoryCheckError(message)) {
        return {
            success: false,
            error: 'CATEGORY_CHECK_FAILED',
            details: message,
            hint: 'Category value does not match the database constraint.'
        };
    }

    if (/row-level security|permission denied|new row violates row-level security policy/i.test(message)) {
        return {
            success: false,
            error: 'RLS_DENIED',
            details: message,
            hint: 'Supabase is blocking INSERT/UPDATE/DELETE by RLS policy for your current API role.'
        };
    }

    if (/bucket|storage|not found|does not exist/i.test(message)) {
        return {
            success: false,
            error: 'STORAGE_ISSUE',
            details: message
        };
    }

    return {
        success: false,
        error: message,
        details: message
    };
}
