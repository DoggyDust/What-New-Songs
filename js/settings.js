document.addEventListener('DOMContentLoaded', () => {
    loadCurrentSettingsIntoForm();
    bindSettingsEvents();
});

function loadCurrentSettingsIntoForm() {
    const db = getDatabase();
    const settings = db.settings || {};

    const modeSelect = document.getElementById('settingModeSelect');
    const themeSelect = document.getElementById('settingThemeSelect');
    const platformSelect = document.getElementById('settingPlatformSelect');
    const colorPicker = document.getElementById('settingColorPicker');
    const bgPicker = document.getElementById('settingBgPicker');
    const customBgSection = document.getElementById('customBgSection');
    const undoColorBtn = document.getElementById('settingUndoColorBtn');
    const undoBgColorBtn = document.getElementById('settingUndoBgColorBtn');

    if (modeSelect) modeSelect.value = settings.mode || 'timeline';
    if (themeSelect) themeSelect.value = settings.theme || 'dark';
    if (platformSelect) platformSelect.value = settings.platform || 'spotify';
    if (colorPicker) colorPicker.value = settings.color || '#4169E1';
    if (bgPicker) bgPicker.value = settings.bgColor || '#121212';

    if (customBgSection) {
        customBgSection.style.display = (settings.theme === 'custom') ? 'flex' : 'none';
    }

    if (undoColorBtn) {
        undoColorBtn.style.display = (typeof getAccentColorHistoryCount === 'function' && getAccentColorHistoryCount() > 0) ? 'inline-flex' : 'none';
    }

    if (undoBgColorBtn) {
        undoBgColorBtn.style.display = (typeof getBgColorHistoryCount === 'function' && getBgColorHistoryCount() > 0) ? 'inline-flex' : 'none';
    }

    loadSpotifyCredentialsIntoSettings();
    populateSingleArtistHistorySelect();
    renderNotificationHistory();
}

function populateSingleArtistHistorySelect() {
    const select = document.getElementById('singleArtistHistorySelect');
    if (!select) return;
    const db = getDatabase();
    const artists = Array.isArray(db.artists) ? [...db.artists] : [];
    artists.sort((a, b) => (a.name || '').localeCompare(b.name || ''));

    select.innerHTML = '<option value="">Select an artist...</option>';
    artists.forEach(artist => {
        const opt = document.createElement('option');
        opt.value = artist.id;
        opt.textContent = artist.name;
        select.appendChild(opt);
    });
}

function loadSpotifyCredentialsIntoSettings() {
    const active = typeof getActiveSpotifyCredentials === 'function' ? getActiveSpotifyCredentials() : { clientId: '', clientSecret: '', isBuiltin: false };
    const saved = typeof getSavedCredentials === 'function' ? getSavedCredentials() : { clientId: '', clientSecret: '' };

    const statusBadge = document.getElementById('credentialsStatusBadge');
    const desc = document.getElementById('credentialsDesc');
    const clientIdInput = document.getElementById('settingClientIdInput');
    const clientSecretInput = document.getElementById('settingClientSecretInput');
    const clearBtn = document.getElementById('clearCredentialsSettingBtn');
    const notice = document.getElementById('credentialsSettingNotice');

    if (clientIdInput) clientIdInput.value = saved.clientId || '';
    if (clientSecretInput) clientSecretInput.value = saved.clientSecret || '';

    const hasCustom = Boolean(saved.clientId && saved.clientSecret);
    if (clearBtn) clearBtn.style.display = hasCustom ? 'inline-block' : 'none';

    const envLabel = (typeof isElectronApp === 'function' && isElectronApp()) ? 'Desktop App' : 'Web Mode';

    if (hasCustom) {
        if (statusBadge) {
            statusBadge.textContent = `🟢 Connected (${envLabel})`;
            statusBadge.style.backgroundColor = 'rgba(65, 105, 225, 0.2)';
            statusBadge.style.color = 'var(--primary-color)';
        }
        if (notice) {
            notice.textContent = 'Your Spotify Developer credentials are saved safely on this device.';
        }
    } else {
        if (statusBadge) {
            statusBadge.textContent = '⚠️ Setup Required';
            statusBadge.style.backgroundColor = 'rgba(226, 33, 52, 0.2)';
            statusBadge.style.color = '#ff6b6b';
        }
        if (notice) {
            notice.textContent = 'Enter your Spotify developer keys to unlock tracker features.';
        }
    }
}

function bindSettingsEvents() {
    const modeSelect = document.getElementById('settingModeSelect');
    const themeSelect = document.getElementById('settingThemeSelect');
    const platformSelect = document.getElementById('settingPlatformSelect');
    const colorPicker = document.getElementById('settingColorPicker');
    const bgPicker = document.getElementById('settingBgPicker');
    const undoColorBtn = document.getElementById('settingUndoColorBtn');
    const undoBgColorBtn = document.getElementById('settingUndoBgColorBtn');
    const testConnBtn = document.getElementById('testConnectionBtn');

    if (modeSelect) {
        modeSelect.addEventListener('change', () => {
            updateAppSettings({ mode: modeSelect.value });
            showToast(`View mode updated to "${modeSelect.options[modeSelect.selectedIndex].text}"`);
        });
    }

    if (themeSelect) {
        themeSelect.addEventListener('change', () => {
            const val = themeSelect.value;
            const customBgSection = document.getElementById('customBgSection');
            if (customBgSection) {
                customBgSection.style.display = (val === 'custom') ? 'flex' : 'none';
            }

            updateAppSettings({ theme: val });
            applyThemeFromSettings();
            showToast(`Theme updated to ${val.charAt(0).toUpperCase() + val.slice(1)} Mode`);
        });
    }

    if (platformSelect) {
        platformSelect.addEventListener('change', () => {
            updateAppSettings({ platform: platformSelect.value });
            showToast(`Music service set to ${platformSelect.options[platformSelect.selectedIndex].text}`);
        });
    }

    if (colorPicker) {
        colorPicker.addEventListener('input', () => {
            const root = document.documentElement;
            const chosenColor = colorPicker.value;
            root.style.setProperty('--primary-color', chosenColor);
            if (typeof calculateHoverColor === 'function') {
                root.style.setProperty('--primary-hover', calculateHoverColor(chosenColor));
            }
            if (typeof hexToRgba === 'function') {
                root.style.setProperty('--accent-glow', hexToRgba(chosenColor, 0.3));
            }
        });

        colorPicker.addEventListener('change', () => {
            const db = getDatabase();
            const currentColor = (db.settings && db.settings.color) || '#4169E1';
            if (typeof pushAccentColorHistory === 'function') {
                pushAccentColorHistory(currentColor);
            }
            updateAppSettings({ color: colorPicker.value });
            applyThemeFromSettings();
            
            if (undoColorBtn) undoColorBtn.style.display = 'inline-flex';
            showToast('Accent color updated!');
        });
    }

    if (undoColorBtn) {
        undoColorBtn.addEventListener('click', () => {
            if (typeof popAccentColorHistory === 'function') {
                const prev = popAccentColorHistory();
                if (prev) {
                    updateAppSettings({ color: prev });
                    if (colorPicker) colorPicker.value = prev;
                    applyThemeFromSettings();
                    if (getAccentColorHistoryCount() === 0) {
                        undoColorBtn.style.display = 'none';
                    }
                    showToast('Reverted accent color change.');
                } else {
                    undoColorBtn.style.display = 'none';
                }
            }
        });
    }

    if (bgPicker) {
        bgPicker.addEventListener('input', () => {
            const root = document.documentElement;
            const chosenBg = bgPicker.value;
            root.style.setProperty('--bg-main', chosenBg);
        });

        bgPicker.addEventListener('change', () => {
            const db = getDatabase();
            const currentBg = (db.settings && db.settings.bgColor) || '#121212';
            if (typeof pushBgColorHistory === 'function') {
                pushBgColorHistory(currentBg);
            }
            updateAppSettings({ bgColor: bgPicker.value });
            applyThemeFromSettings();

            if (undoBgColorBtn) undoBgColorBtn.style.display = 'inline-flex';
            showToast('Background color updated!');
        });
    }

    if (undoBgColorBtn) {
        undoBgColorBtn.addEventListener('click', () => {
            if (typeof popBgColorHistory === 'function') {
                const prev = popBgColorHistory();
                if (prev) {
                    updateAppSettings({ bgColor: prev });
                    if (bgPicker) bgPicker.value = prev;
                    applyThemeFromSettings();
                    if (getBgColorHistoryCount() === 0) {
                        undoBgColorBtn.style.display = 'none';
                    }
                    showToast('Reverted background color change.');
                } else {
                    undoBgColorBtn.style.display = 'none';
                }
            }
        });
    }

    const toggleSecretBtn = document.getElementById('settingToggleSecretBtn');
    if (toggleSecretBtn) {
        toggleSecretBtn.addEventListener('click', () => {
            const secretInput = document.getElementById('settingClientSecretInput');
            if (!secretInput) return;
            const isPassword = secretInput.type === 'password';
            secretInput.type = isPassword ? 'text' : 'password';
            toggleSecretBtn.textContent = isPassword ? '🙈' : '👁️';
        });
    }

    const saveCredBtn = document.getElementById('saveCredentialsSettingBtn');
    if (saveCredBtn) {
        saveCredBtn.addEventListener('click', async () => {
            const clientIdInput = document.getElementById('settingClientIdInput');
            const clientSecretInput = document.getElementById('settingClientSecretInput');
            const id = clientIdInput ? clientIdInput.value.trim() : '';
            const secret = clientSecretInput ? clientSecretInput.value.trim() : '';

            if (!id && !secret) {
                showToast('Enter Client ID and Client Secret', 'error');
                return;
            }

            if (!id && secret) {
                showToast('Enter Client ID', 'error');
                return;
            }

            if (id && !secret) {
                saveCredBtn.disabled = true;
                saveCredBtn.textContent = 'Verifying...';
                try {
                    const decrypted = await decryptCredentialsWithPin(id);
                    if (decrypted && decrypted.clientId && decrypted.clientSecret) {
                        saveSpotifyCredentials(decrypted.clientId, decrypted.clientSecret);
                        localStorage.setItem('spotify_auth_method', 'pin');
                        loadSpotifyCredentialsIntoSettings();
                        showToast('Spotify credentials verified and saved!', 'success');
                        saveCredBtn.disabled = false;
                        saveCredBtn.textContent = 'Save Credentials';
                        return;
                    } else {
                        throw new Error('Invalid credentials');
                    }
                } catch (err) {
                    saveCredBtn.disabled = false;
                    saveCredBtn.textContent = 'Save Credentials';
                    showToast('Enter Client Secret', 'error');
                    return;
                }
            }

            saveCredBtn.disabled = true;
            saveCredBtn.textContent = 'Verifying...';

            const test = await testSpotifyCredentials(id, secret);
            if (test.success) {
                saveSpotifyCredentials(id, secret);
                localStorage.setItem('spotify_auth_method', 'custom');
                loadSpotifyCredentialsIntoSettings();
                showToast('Spotify credentials verified and saved!', 'success');
            } else {
                showToast(test.error || 'Failed to verify credentials with Spotify.', 'error');
            }

            saveCredBtn.disabled = false;
            saveCredBtn.textContent = 'Save Credentials';
        });
    }

    const clearCredBtn = document.getElementById('clearCredentialsSettingBtn');
    if (clearCredBtn) {
        clearCredBtn.addEventListener('click', () => {
            clearSpotifyCredentials();
            loadSpotifyCredentialsIntoSettings();
            showToast('Spotify credentials cleared.', 'info');
        });
    }

    if (testConnBtn) {
        testConnBtn.addEventListener('click', testSpotifyConnection);
    }

    const testInternetBtn = document.getElementById('testInternetBtn');
    if (testInternetBtn) {
        testInternetBtn.addEventListener('click', testInternetConnection);
    }

    const fetchFullHistoryBtn = document.getElementById('fetchFullHistoryBtn');
    if (fetchFullHistoryBtn) {
        fetchFullHistoryBtn.addEventListener('click', runFetchFullHistory);
    }

    const fullHistoryDropdownBtn = document.getElementById('fullHistoryDropdownBtn');
    const fullHistoryOptionsPanel = document.getElementById('fullHistoryOptionsPanel');
    if (fullHistoryDropdownBtn && fullHistoryOptionsPanel) {
        fullHistoryDropdownBtn.addEventListener('click', () => {
            const isOpen = fullHistoryOptionsPanel.style.display === 'flex';
            fullHistoryOptionsPanel.style.display = isOpen ? 'none' : 'flex';
            fullHistoryDropdownBtn.textContent = isOpen ? '▾' : '▴';
            fullHistoryDropdownBtn.setAttribute('aria-expanded', String(!isOpen));
            if (!isOpen) populateSingleArtistHistorySelect();
        });
    }

    const fetchAllHistoryOptionBtn = document.getElementById('fetchAllHistoryOptionBtn');
    if (fetchAllHistoryOptionBtn) {
        fetchAllHistoryOptionBtn.addEventListener('click', runFetchFullHistory);
    }

    const fetchSingleArtistHistoryBtn = document.getElementById('fetchSingleArtistHistoryBtn');
    if (fetchSingleArtistHistoryBtn) {
        fetchSingleArtistHistoryBtn.addEventListener('click', runFetchSingleArtistHistory);
    }

    document.querySelectorAll('.install-guide-toggle').forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.closest('.install-guide-tab');
            const body = tab ? tab.querySelector('.install-guide-body') : null;
            const arrow = btn.querySelector('.install-guide-arrow');
            if (!body) return;
            const isOpen = body.style.display === 'block';
            body.style.display = isOpen ? 'none' : 'block';
            btn.setAttribute('aria-expanded', String(!isOpen));
            if (arrow) arrow.textContent = isOpen ? '▾' : '▴';
        });
    });

    const exportBtn = document.getElementById('exportDataBtn');
    const importBtn = document.getElementById('importDataBtn');
    const importFileInput = document.getElementById('importFileInput');
    const importNotice = document.getElementById('importStatusNotice');

    if (exportBtn) {
        exportBtn.addEventListener('click', () => {
            try {
                const res = exportDatabaseToFile();
                showToast(`Data exported to ${res.fileName}`, 'success');
            } catch (err) {
                showToast('Failed to export data.', 'error');
            }
        });
    }

    if (importBtn && importFileInput) {
        importBtn.addEventListener('click', () => {
            importFileInput.value = '';
            importFileInput.click();
        });

        importFileInput.addEventListener('change', (e) => {
            const file = e.target.files && e.target.files[0];
            if (!file) return;

            const reader = new FileReader();
            reader.onload = (event) => {
                const content = event.target.result;
                const result = validateAndImportDatabase(content);

                if (importNotice) {
                    importNotice.style.display = 'block';
                    if (result.success) {
                        importNotice.className = 'import-notice-success';
                        importNotice.textContent = '✓ Success importing data';
                    } else {
                        importNotice.className = 'import-notice-error';
                        importNotice.textContent = '✕ ' + (result.error || 'Error importing data');
                    }
                }

                if (result.success) {
                    showToast('Success importing data', 'success');
                    loadCurrentSettingsIntoForm();
                    applyThemeFromSettings();
                    updateNavFollowingBadge();
                } else {
                    showToast(result.error || 'Error importing data', 'error');
                }
            };

            reader.onerror = () => {
                if (importNotice) {
                    importNotice.style.display = 'block';
                    importNotice.className = 'import-notice-error';
                    importNotice.textContent = '✕ Error importing data: Could not read file.';
                }
                showToast('Error importing data', 'error');
            };

            reader.readAsText(file);
        });
    }

    const moreBtn = document.getElementById('notificationHistoryMoreBtn');
    if (moreBtn) {
        moreBtn.addEventListener('click', () => {
            isNotificationHistoryExpanded = true;
            renderNotificationHistory();
        });
    }

    const clearHistoryBtn = document.getElementById('clearNotificationHistoryBtn');
    if (clearHistoryBtn) {
        clearHistoryBtn.addEventListener('click', () => {
            localStorage.removeItem('system_notification_history');
            isNotificationHistoryExpanded = false;
            renderNotificationHistory();
            showToast('Notification history cleared.', 'info');
        });
    }
}

async function testSpotifyConnection() {
    const statusEl = document.getElementById('connectionStatusText');
    const testBtn = document.getElementById('testConnectionBtn');

    if (testBtn) testBtn.disabled = true;
    if (statusEl) {
        statusEl.textContent = 'Testing connection with Spotify API...';
        statusEl.style.color = 'var(--text-secondary)';
    }

    const creds = typeof getActiveSpotifyCredentials === 'function' 
        ? getActiveSpotifyCredentials() 
        : { clientId: '', clientSecret: '', isBuiltin: false };

    if (!creds.clientId || !creds.clientSecret) {
        if (statusEl) {
            statusEl.textContent = '⚠️ No Spotify credentials configured. Please enter your Client ID & Secret above.';
            statusEl.style.color = '#f59e0b';
        }
        showToast('Spotify credentials missing.', 'error');
        if (testBtn) testBtn.disabled = false;
        return;
    }

    try {
        const test = await testSpotifyCredentials(creds.clientId, creds.clientSecret);
        if (test.success) {
            if (statusEl) {
                const credType = creds.isBuiltin ? 'app credentials' : 'custom credentials';
                statusEl.textContent = `🟢 Connected successfully using ${credType}!`;
                statusEl.style.color = 'var(--primary-color)';
            }
            showToast('Spotify connection verified!', 'success');
        } else {
            if (statusEl) {
                statusEl.textContent = `🔴 Connection failed: ${test.error}`;
                statusEl.style.color = '#E22134';
            }
            showToast('Spotify connection failed.', 'error');
        }
    } catch (error) {
        if (statusEl) {
            statusEl.textContent = '🔴 Connection failed. Please check network connection.';
            statusEl.style.color = '#E22134';
        }
        showToast('Spotify connection failed.', 'error');
    } finally {
        if (testBtn) testBtn.disabled = false;
    }
}

async function testInternetConnection() {
    const statusEl = document.getElementById('internetStatusText');
    const testBtn = document.getElementById('testInternetBtn');

    if (testBtn) testBtn.disabled = true;
    if (statusEl) {
        statusEl.textContent = 'Testing internet connectivity...';
        statusEl.style.color = 'var(--text-secondary)';
    }

    try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 6000);

        const response = await fetch(`https://dns.google/resolve?name=spotify.com&_t=${Date.now()}`, {
            method: 'GET',
            mode: 'cors',
            signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (response.ok) {
            if (statusEl) {
                statusEl.textContent = '🟢 Internet connection active!';
                statusEl.style.color = 'var(--primary-color)';
            }
            showToast('Internet connection verified!', 'success');
        } else {
            throw new Error(`HTTP ${response.status}`);
        }
    } catch (error) {
        try {
            const controller2 = new AbortController();
            const timeoutId2 = setTimeout(() => controller2.abort(), 6000);
            const fallbackRes = await fetch(`https://itunes.apple.com/search?term=music&limit=1&_t=${Date.now()}`, {
                method: 'GET',
                signal: controller2.signal
            });
            clearTimeout(timeoutId2);

            if (fallbackRes.ok) {
                if (statusEl) {
                    statusEl.textContent = '🟢 Internet connection active!';
                    statusEl.style.color = 'var(--primary-color)';
                }
                showToast('Internet connection verified!', 'success');
                return;
            }
        } catch (_) {}

        if (statusEl) {
            statusEl.textContent = '🔴 No internet connection.';
            statusEl.style.color = '#E22134';
        }
        showToast('Internet connection check failed.', 'error');
    } finally {
        if (testBtn) testBtn.disabled = false;
    }
}

async function runFetchFullHistory() {
    const statusEl = document.getElementById('fullHistoryStatusText');
    const btn = document.getElementById('fetchFullHistoryBtn');
    const db = getDatabase();

    if (!db.artists || db.artists.length === 0) {
        showToast('No artists followed yet. Follow artists first!', 'error');
        if (statusEl) {
            statusEl.textContent = '⚠️ No followed artists to fetch.';
            statusEl.style.color = '#f59e0b';
        }
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Fetching...';
    }
    if (statusEl) {
        statusEl.textContent = `Fetching full history for ${db.artists.length} artist${db.artists.length === 1 ? '' : 's'}...`;
        statusEl.style.color = 'var(--text-secondary)';
    }

    try {
        const fetched = await fetchAllFollowedReleases(db.artists, {
            mode: 'full',
            force: true,
            onProgress: (current, total, artist) => {
                if (statusEl && artist) {
                    statusEl.textContent = `Fetching ${current} of ${total}: ${artist.name}...`;
                }
            }
        });

        if (!fetched || fetched.length === 0) {
            if (statusEl) {
                statusEl.textContent = '🔴 Fetch failed or no releases returned.';
                statusEl.style.color = '#E22134';
            }
            showToast('New releases search failed', 'error');
            return;
        }

        const merged = (typeof saveReleasesToCache === 'function')
            ? saveReleasesToCache(fetched)
            : fetched;

        if (statusEl) {
            statusEl.textContent = `🟢 Stored ${merged.length} total releases across ${db.artists.length} artist${db.artists.length === 1 ? '' : 's'}.`;
            statusEl.style.color = 'var(--primary-color)';
        }
        showToast(`Full history updated! Stored ${merged.length} releases.`, 'success');
    } catch (error) {
        if (statusEl) {
            statusEl.textContent = '🔴 Error fetching full history.';
            statusEl.style.color = '#E22134';
        }
        showToast('New releases search failed', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Fetch Full History';
        }
    }
}

async function runFetchSingleArtistHistory() {
    const select = document.getElementById('singleArtistHistorySelect');
    const statusEl = document.getElementById('fullHistoryStatusText');
    const btn = document.getElementById('fetchSingleArtistHistoryBtn');
    const artistId = select ? select.value : '';

    if (!artistId) {
        showToast('Please select an artist first.', 'error');
        return;
    }

    const db = getDatabase();
    const artist = (db.artists || []).find(a => a.id === artistId);
    if (!artist) {
        showToast('Selected artist not found.', 'error');
        return;
    }

    if (btn) {
        btn.disabled = true;
        btn.textContent = 'Fetching...';
    }
    if (statusEl) {
        statusEl.textContent = `Fetching full history for ${artist.name}...`;
        statusEl.style.color = 'var(--text-secondary)';
    }

    try {
        const fetched = await fetchArtistReleases(artist.id, 20, artist.name);
        if (!fetched || fetched.length === 0) {
            if (statusEl) {
                statusEl.textContent = `🔴 No releases found for ${artist.name}.`;
                statusEl.style.color = '#E22134';
            }
            showToast('New releases search failed', 'error');
            return;
        }

        if (typeof saveReleasesToCache === 'function') {
            saveReleasesToCache(fetched);
        }
        if (typeof markArtistsChecked === 'function') {
            markArtistsChecked([artist.id], Date.now());
        }

        if (statusEl) {
            statusEl.textContent = `🟢 Stored ${fetched.length} releases for ${artist.name}.`;
            statusEl.style.color = 'var(--primary-color)';
        }
        showToast(`Stored ${fetched.length} releases for ${artist.name}!`, 'success');
    } catch (error) {
        if (statusEl) {
            statusEl.textContent = `🔴 Error fetching history for ${artist.name}.`;
            statusEl.style.color = '#E22134';
        }
        showToast('New releases search failed', 'error');
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.textContent = 'Fetch Artist';
        }
    }
}

let isNotificationHistoryExpanded = false;

function renderNotificationHistory() {
    const listEl = document.getElementById('notificationHistoryList');
    const moreContainer = document.getElementById('notificationHistoryMoreContainer');
    if (!listEl) return;

    let history = [];
    try {
        const str = localStorage.getItem('system_notification_history');
        if (str) history = JSON.parse(str);
    } catch (_) {}

    if (!Array.isArray(history) || history.length === 0) {
        listEl.innerHTML = '<div style="color: var(--text-muted); font-size: 12px; padding: 6px 0;">No notification history yet.</div>';
        if (moreContainer) moreContainer.style.display = 'none';
        listEl.classList.remove('is-expanded');
        return;
    }

    listEl.innerHTML = '';

    const displayed = isNotificationHistoryExpanded ? history : history.slice(0, 3);

    if (isNotificationHistoryExpanded) {
        listEl.classList.add('is-expanded');
        if (moreContainer) moreContainer.style.display = 'none';
    } else {
        listEl.classList.remove('is-expanded');
        if (moreContainer) {
            moreContainer.style.display = history.length > 3 ? 'block' : 'none';
        }
    }

    displayed.forEach(item => {
        const row = document.createElement('div');
        row.className = `notification-history-item item-${item.type || 'info'}`;

        const icon = item.type === 'success' ? '✅' : (item.type === 'error' ? '❌' : 'ℹ️');

        let timeStr = '';
        if (item.timestamp) {
            const d = new Date(item.timestamp);
            const day = String(d.getDate()).padStart(2, '0');
            const month = String(d.getMonth() + 1).padStart(2, '0');
            const hours = String(d.getHours()).padStart(2, '0');
            const mins = String(d.getMinutes()).padStart(2, '0');
            timeStr = `${day}/${month} ${hours}:${mins}`;
        }

        row.innerHTML = `
            <div class="notification-history-msg">
                <span>${icon}</span>
                <span>${escapeHtml(item.message || '')}</span>
            </div>
            <div class="notification-history-time">${timeStr}</div>
        `;

        listEl.appendChild(row);
    });
}

function escapeHtml(str) {
    if (!str || typeof str !== 'string') return '';
    return str
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}
