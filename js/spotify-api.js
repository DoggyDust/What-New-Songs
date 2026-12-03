const ENCRYPTED_CREDENTIALS_STORE = {
    salt: '8fa9af5aa9f652ae3dfd015cd56efc59',
    iv: '95f9f3db5542f80d91561f44',
    ciphertext: '7242d4d82bce0be56be67e678d7ed5b40a62ded19802d9009f7007fda64785b56c99e818d03901fa4ec7fd066770310f119ff5baea7ec854dd4097be59591ca3549717e9bcc46abccff8a11e420d5d4a7f22d488322c236726a4f9bdd1216eb5bf',
    tag: 'c36a036931fd985cf8ff295977845131'
};

function hexToBytes(hex) {
    const bytes = new Uint8Array(hex.length / 2);
    for (let i = 0; i < bytes.length; i++) {
        bytes[i] = parseInt(hex.substr(i * 2, 2), 16);
    }
    return bytes;
}

async function decryptCredentialsWithPin(pin) {
    if (!pin || typeof pin !== 'string') {
        throw new Error('Please enter a valid PIN.');
    }

    const cryptoObj = (typeof globalThis !== 'undefined' && globalThis.crypto)
        ? globalThis.crypto
        : (typeof window !== 'undefined' && window.crypto)
            ? window.crypto
            : (typeof require !== 'undefined' ? require('crypto').webcrypto : null);
    if (!cryptoObj || !cryptoObj.subtle) {
        throw new Error('Web Cryptography API is not available on this browser.');
    }

    const cleanPin = pin.trim();
    const encoder = new TextEncoder();
    const pinBuffer = encoder.encode(cleanPin);

    const keyMaterial = await cryptoObj.subtle.importKey(
        'raw',
        pinBuffer,
        { name: 'PBKDF2' },
        false,
        ['deriveKey']
    );

    const key = await cryptoObj.subtle.deriveKey(
        {
            name: 'PBKDF2',
            salt: hexToBytes(ENCRYPTED_CREDENTIALS_STORE.salt),
            iterations: 100000,
            hash: 'SHA-256'
        },
        keyMaterial,
        { name: 'AES-GCM', length: 256 },
        false,
        ['decrypt']
    );

    const cipherBytes = hexToBytes(ENCRYPTED_CREDENTIALS_STORE.ciphertext);
    const tagBytes = hexToBytes(ENCRYPTED_CREDENTIALS_STORE.tag);
    const combined = new Uint8Array(cipherBytes.length + tagBytes.length);
    combined.set(cipherBytes);
    combined.set(tagBytes, cipherBytes.length);

    const decryptedBuffer = await cryptoObj.subtle.decrypt(
        {
            name: 'AES-GCM',
            iv: hexToBytes(ENCRYPTED_CREDENTIALS_STORE.iv)
        },
        key,
        combined
    );

    const decryptedJson = new TextDecoder().decode(decryptedBuffer);
    return JSON.parse(decryptedJson);
}


const SPOTIFY_TOKEN_URL = 'https://accounts.spotify.com/api/token';
const SPOTIFY_API_BASE = 'https://api.spotify.com/v1';

let cachedAccessToken = null;
let tokenExpiresAt = 0;

function isElectronApp() {
    return Boolean(
        (typeof window !== 'undefined' && window.process && window.process.versions && window.process.versions.electron) ||
        (typeof window !== 'undefined' && window.require) ||
        (typeof navigator === 'object' && typeof navigator.userAgent === 'string' && navigator.userAgent.toLowerCase().includes(' electron/'))
    );
}

function getActiveSpotifyCredentials() {
    const custom = (typeof getSavedCredentials === 'function')
        ? getSavedCredentials()
        : {
            clientId: localStorage.getItem('spotify_client_id') || '',
            clientSecret: localStorage.getItem('spotify_client_secret') || ''
        };

    if (custom.clientId && custom.clientSecret) {
        return {
            clientId: custom.clientId.trim(),
            clientSecret: custom.clientSecret.trim(),
            isBuiltin: false,
            source: 'custom'
        };
    }

    return {
        clientId: '',
        clientSecret: '',
        isBuiltin: false,
        source: 'none'
    };
}

function hasSpotifyCredentials() {
    const creds = getActiveSpotifyCredentials();
    return Boolean(creds.clientId && creds.clientSecret);
}

function resetSpotifyTokenCache() {
    cachedAccessToken = null;
    tokenExpiresAt = 0;
}

async function testSpotifyCredentials(clientId, clientSecret) {
    const active = getActiveSpotifyCredentials();
    const targetId = (clientId !== undefined ? clientId : active.clientId).trim();
    const targetSecret = (clientSecret !== undefined ? clientSecret : active.clientSecret).trim();

    if (!targetId || !targetSecret) {
        return {
            success: false,
            error: 'Missing credentials. Both Client ID and Client Secret are required.'
        };
    }

    try {
        const basicAuth = btoa(`${targetId}:${targetSecret}`);
        const response = await fetch(SPOTIFY_TOKEN_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Authorization': `Basic ${basicAuth}`
            },
            body: 'grant_type=client_credentials'
        });

        if (!response.ok) {
            let errorDetail = '';
            try {
                const errData = await response.json();
                errorDetail = errData.error_description || errData.error || '';
            } catch (_) { }

            return {
                success: false,
                status: response.status,
                error: (response.status === 400 || response.status === 401)
                    ? 'Spotify rejected credentials (Invalid Client ID or Secret). Please check your Spotify Developer Dashboard.'
                    : `Spotify Auth failed (HTTP ${response.status})${errorDetail ? ': ' + errorDetail : ''}`
            };
        }

        const data = await response.json();
        if (data.access_token) {
            return {
                success: true,
                token: data.access_token,
                expiresIn: data.expires_in
            };
        }
        return { success: false, error: 'Spotify returned an empty access token.' };
    } catch (networkErr) {
        return {
            success: false,
            error: `Network error connecting to Spotify: ${networkErr.message || 'Check your internet connection.'}`
        };
    }
}

async function getSpotifyToken() {
    const creds = getActiveSpotifyCredentials();
    if (!creds.clientId || !creds.clientSecret) {
        console.warn('// Spotify API: No credentials configured.');
        if (typeof window !== 'undefined' && typeof window.openCredentialsModal === 'function') {
            window.openCredentialsModal();
        }
        return null;
    }

    const now = Date.now();
    if (cachedAccessToken && now < tokenExpiresAt - 60000) {
        return cachedAccessToken;
    }

    try {
        const basicAuth = btoa(`${creds.clientId}:${creds.clientSecret}`);

        const response = await fetch(SPOTIFY_TOKEN_URL, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Authorization': `Basic ${basicAuth}`
            },
            body: 'grant_type=client_credentials'
        });

        if (!response.ok) {
            if (response.status === 400 || response.status === 401) {
                if (!creds.isBuiltin && typeof window !== 'undefined' && typeof window.openCredentialsModal === 'function') {
                    window.openCredentialsModal({ errorMessage: 'Spotify rejected your stored credentials. Please update them.' });
                }
            }
            throw new Error(`Spotify Auth HTTP Error: ${response.status}`);
        }

        const data = await response.json();

        if (data.access_token) {
            cachedAccessToken = data.access_token;
            tokenExpiresAt = now + (data.expires_in * 1000);
            return cachedAccessToken;
        } else {
            throw new Error('No access_token returned by Spotify.');
        }
    } catch (error) {
        console.error('// Spotify API Error: Failed to acquire access token:', error);
        return null;
    }
}

async function searchSpotifyArtists(query) {
    if (!query || !query.trim()) return [];

    try {
        const token = await getSpotifyToken();
        if (token) {
            const url = `${SPOTIFY_API_BASE}/search?q=${encodeURIComponent(query)}&type=artist&limit=10`;
            const response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.ok) {
                const data = await response.json();
                if (data.artists && data.artists.items && data.artists.items.length > 0) {
                    return data.artists.items;
                }
            }
        }
    } catch (_) {}

    try {
        const clean = query.replace(/["\\]/g, '').trim();
        const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&entity=musicArtist&limit=10`;
        const res = await fetch(itunesUrl);
        if (res.ok) {
            const data = await res.json();
            if (data.results && data.results.length > 0) {
                return data.results.map(a => ({
                    id: 'itunes_art_' + a.artistId,
                    name: a.artistName,
                    genres: a.primaryGenreName ? [a.primaryGenreName] : [],
                    images: [],
                    external_urls: {
                        spotify: `https://open.spotify.com/search/${encodeURIComponent(a.artistName)}`,
                        apple: a.artistLinkUrl
                    }
                }));
            }
        }
    } catch (_) {}

    return [];
}

function extractArtistId(text) {
    if (!text) return null;
    const cleanText = text.trim();

    const urlMatch = cleanText.match(/artist\/([a-zA-Z0-9]{22})/);
    if (urlMatch) return urlMatch[1];

    const uriMatch = cleanText.match(/spotify:artist:([a-zA-Z0-9]{22})/);
    if (uriMatch) return uriMatch[1];

    const rawIdMatch = cleanText.match(/^[a-zA-Z0-9]{22}$/);
    if (rawIdMatch) return rawIdMatch[0];

    return null;
}

async function getArtistById(artistId) {
    const token = await getSpotifyToken();
    if (!token) return null;

    try {
        const response = await fetch(`${SPOTIFY_API_BASE}/artists/${artistId}`, {
            headers: { 'Authorization': `Bearer ${token}` }
        });

        if (!response.ok) return null;
        return await response.json();
    } catch (error) {
        console.error(`// Spotify API Error: Failed fetching artist ${artistId}:`, error);
        return null;
    }
}

async function fetchArtistReleases(artistId, limit = 50, artistName = '') {
    if (!artistName && typeof getDatabase === 'function') {
        const db = getDatabase();
        const found = db.artists && db.artists.find(a => a.id === artistId);
        if (found) artistName = found.name;
    }

    let token = null;
    try {
        token = await getSpotifyToken();
    } catch (_) {}

    if (token && artistId && !String(artistId).startsWith('itunes_')) {
        try {
            const url = `${SPOTIFY_API_BASE}/artists/${artistId}/albums?include_groups=single,album&limit=${Math.min(limit, 50)}`;
            let response = await fetch(url, {
                headers: { 'Authorization': `Bearer ${token}` }
            });

            if (response.status === 401) {
                resetSpotifyTokenCache();
                token = await getSpotifyToken();
                if (token) {
                    response = await fetch(url, {
                        headers: { 'Authorization': `Bearer ${token}` }
                    });
                }
            }

            if (response.ok) {
                const data = await response.json();
                if (data.items && data.items.length > 0) {
                    return data.items;
                }
            }
        } catch (_) {}
    }

    if (token && artistName) {
        try {
            const cleanName = artistName.replace(/["\\]/g, '').trim();
            const searchQueries = [
                `artist:"${cleanName}"`,
                `artist:${cleanName}`,
                cleanName
            ];

            for (const sq of searchQueries) {
                const searchUrl = `${SPOTIFY_API_BASE}/search?q=${encodeURIComponent(sq)}&type=album&limit=20`;
                const searchRes = await fetch(searchUrl, {
                    headers: { 'Authorization': `Bearer ${token}` }
                });

                if (searchRes.ok) {
                    const searchData = await searchRes.json();
                    const items = (searchData.albums && searchData.albums.items) ? searchData.albums.items : [];
                    const matching = items.filter(it => it.artists && it.artists.some(a =>
                        (artistId && a.id === artistId) ||
                        (a.name && a.name.toLowerCase() === cleanName.toLowerCase())
                    ));

                    if (matching.length > 0) {
                        return matching;
                    }
                } else if (searchRes.status === 401) {
                    resetSpotifyTokenCache();
                    break;
                }
            }
        } catch (_) {}
    }

    if (artistName) {
        try {
            const clean = artistName.replace(/["\\]/g, '').trim();
            const itunesUrl = `https://itunes.apple.com/search?term=${encodeURIComponent(clean)}&entity=album&attribute=artistTerm&limit=${Math.min(limit, 30)}`;
            const res = await fetch(itunesUrl);
            if (res.ok) {
                const data = await res.json();
                if (data.results && data.results.length > 0) {
                    const cleanLower = clean.toLowerCase();
                    const matching = data.results.filter(it => it.artistName && (
                        it.artistName.toLowerCase().includes(cleanLower) ||
                        cleanLower.includes(it.artistName.toLowerCase())
                    ));
                    if (matching.length > 0) {
                        return matching.map(it => {
                            const rawName = it.collectionName || '';
                            const isSingle = /\s*[-–—]\s*single\b|\s*[\(\[]\s*single\s*[\)\]]/i.test(rawName);
                            const cleanTitle = rawName.replace(/\s*[-–—]\s*single\s*$/i, '').replace(/\s*[\(\[]\s*single\s*[\)\]]\s*$/i, '').trim() || rawName;
                            return {
                                id: 'itunes_' + it.collectionId,
                                name: cleanTitle,
                                release_date: it.releaseDate ? it.releaseDate.split('T')[0] : '',
                                release_date_precision: 'day',
                                images: it.artworkUrl100 ? [{ url: it.artworkUrl100.replace('100x100bb', '600x600bb') }] : [],
                                artists: [{ id: artistId || '', name: it.artistName }],
                                external_urls: {
                                    spotify: `https://open.spotify.com/search/${encodeURIComponent(it.artistName + ' ' + cleanTitle)}`,
                                    apple: it.collectionViewUrl
                                },
                                album_type: isSingle ? 'single' : 'album'
                            };
                        });
                    }
                }
            }
        } catch (_) {}
    }

    return [];
}

async function fetchAllFollowedReleases(followedArtists, options = {}) {
    if (!followedArtists || followedArtists.length === 0) {
        const empty = [];
        empty.checkedCount = 0;
        return empty;
    }

    const mode = options.mode === 'full' ? 'full' : 'quick';
    const force = Boolean(options.force);
    const onProgress = typeof options.onProgress === 'function' ? options.onProgress : null;
    const limitPerArtist = mode === 'full' ? 20 : 3;
    const SIX_HOURS_MS = 6 * 60 * 60 * 1000;
    const now = Date.now();
    const hasCache = Boolean(localStorage.getItem('cachedReleases'));

    const db = typeof getDatabase === 'function' ? getDatabase() : { favoriteArtists: [] };
    const favIds = new Set(db.favoriteArtists || []);

    const sortedArtists = [...followedArtists].sort((a, b) => {
        const aFav = favIds.has(a.id) ? 1 : 0;
        const bFav = favIds.has(b.id) ? 1 : 0;
        return bFav - aFav;
    });

    const artistsToCheck = sortedArtists.filter(artist => {
        if (mode === 'full' || force || !hasCache) return true;
        const lastChecked = typeof getArtistLastChecked === 'function' ? getArtistLastChecked(artist.id) : 0;
        return (now - lastChecked) > SIX_HOURS_MS;
    });

    if (artistsToCheck.length === 0) {
        const skipped = [];
        skipped.checkedCount = 0;
        return skipped;
    }

    let combinedReleases = [];
    const checkedIds = [];
    const BATCH_SIZE = mode === 'full' ? 1 : 3;
    const DELAY_MS = mode === 'full' ? 150 : 60;

    for (let i = 0; i < artistsToCheck.length; i += BATCH_SIZE) {
        const batch = artistsToCheck.slice(i, i + BATCH_SIZE);
        if (onProgress) {
            onProgress(i + 1, artistsToCheck.length, batch[0]);
        }
        const batchPromises = batch.map(artist => fetchArtistReleases(artist.id, limitPerArtist, artist.name));
        const batchResults = await Promise.all(batchPromises);

        batchResults.forEach((releases, idx) => {
            if (Array.isArray(releases) && releases.length > 0) {
                combinedReleases.push(...releases);
                checkedIds.push(batch[idx].id);
            }
        });

        if (i + BATCH_SIZE < artistsToCheck.length) {
            await new Promise(r => setTimeout(r, DELAY_MS));
        }
    }

    if (checkedIds.length > 0 && typeof markArtistsChecked === 'function') {
        markArtistsChecked(checkedIds, Date.now());
    }

    const uniqueMap = new Map();
    combinedReleases.forEach(item => {
        if (!item || !item.id) return;
        const key = (typeof getReleaseDedupeKey === 'function') ? (getReleaseDedupeKey(item) || item.id) : item.id;
        const existing = uniqueMap.get(key);
        if (!existing || (!String(item.id).startsWith('itunes_') && String(existing.id).startsWith('itunes_'))) {
            uniqueMap.set(key, item);
        }
    });

    const uniqueReleases = Array.from(uniqueMap.values());
    uniqueReleases.sort((a, b) => new Date(b.release_date) - new Date(a.release_date));
    uniqueReleases.checkedCount = artistsToCheck.length;

    return uniqueReleases;
}

async function openInMusicService(spotifyUrl, artistName, albumTitle, targetPlatform = 'spotify') {
    const searchQuery = encodeURIComponent(`${artistName} ${albumTitle}`);

    if (targetPlatform === 'spotify') {
        openExternalUrl(spotifyUrl);
        return;
    }

    if (targetPlatform === 'apple') {
        try {
            const res = await fetch(`https://itunes.apple.com/search?term=${searchQuery}&media=music&limit=1`);
            const data = await res.json();
            if (data.results && data.results.length > 0) {
                const appleUrl = data.results[0].collectionViewUrl || data.results[0].trackViewUrl;
                openExternalUrl(appleUrl);
                return;
            }
        } catch (e) {
        }
        openExternalUrl(`https://music.apple.com/search?term=${searchQuery}`);
        return;
    }

    if (targetPlatform === 'youtube') {
        openExternalUrl(`https://music.youtube.com/search?q=${searchQuery}`);
        return;
    }

    openExternalUrl(spotifyUrl);
}

function openExternalUrl(url) {
    if (!url) return;
    try {
        if (window.require) {
            const { shell } = window.require('electron');
            if (shell && shell.openExternal) {
                shell.openExternal(url);
                return;
            }
        }
    } catch (e) {
    }
    const isStandalone = (typeof window !== 'undefined' && window.navigator && window.navigator.standalone) ||
                         (typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(display-mode: standalone)').matches);
    if (isStandalone) {
        window.location.href = url;
        return;
    }
    window.open(url, '_blank', 'noopener,noreferrer');
}
