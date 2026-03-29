// ============================================
// LabDevGaMo - Product Detail Page Controller
// ============================================

(function() {
    'use strict';

    const FALLBACK_IMAGE = 'https://via.placeholder.com/1600x900/0a0a0a/00f2ff?text=No+Image';

    const dom = {
        loading: document.getElementById('detailLoading'),
        errorBox: document.getElementById('detailError'),
        errorText: document.getElementById('detailErrorText'),
        content: document.getElementById('detailContent'),
        thumbnail: document.getElementById('detailThumbnail'),
        title: document.getElementById('detailTitle'),
        category: document.getElementById('detailCategory'),
        badge: document.getElementById('detailBadge'),
        description: document.getElementById('detailDescription'),
        techStack: document.getElementById('detailTechStack'),
        actions: document.getElementById('detailActions'),
        demoCard: document.getElementById('detailDemoCard'),
        demoContainer: document.getElementById('detailDemoContainer')
    };

    document.addEventListener('DOMContentLoaded', init);

    async function init() {
        const projectId = getProjectIdFromUrl();

        if (!projectId) {
            showError('Missing product id in URL. Open this page using a product card from homepage.');
            return;
        }

        if (!window.LabDevGaMo || typeof window.LabDevGaMo.getProjectById !== 'function') {
            showError('App initialization is not ready. Please refresh and try again.');
            return;
        }

        try {
            const project = await window.LabDevGaMo.getProjectById(projectId);
            if (!project) {
                showError('Product not found or has been removed.');
                return;
            }

            const normalized = normalizeProject(project);
            renderProject(normalized);

            if (window.SEOManager && typeof window.SEOManager.updateProductMeta === 'function') {
                window.SEOManager.updateProductMeta({
                    ...project,
                    thumbnail_url: normalized.thumbnail,
                    title: normalized.title,
                    description: normalized.description
                });
            }
        } catch (error) {
            showError(error && error.message ? error.message : 'Could not fetch product details.');
        }
    }

    function getProjectIdFromUrl() {
        const params = new URLSearchParams(window.location.search);
        return toCleanString(params.get('id'));
    }

    function normalizeProject(project) {
        const github = normalizeUrl(firstDefined(project, [
            'github_link',
            'source_link',
            'repository',
            'repo_url'
        ]));

        const demo = normalizeUrl(firstDefined(project, [
            'demo_link',
            'demo_url',
            'video_demo',
            'video_url'
        ]));

        let download = normalizeUrl(firstDefined(project, [
            'download',
            'download_link',
            'file_link',
            'asset_link'
        ]));

        let downloadUrlLegacy = normalizeUrl(firstDefined(project, ['download_url']));

        if (!download && downloadUrlLegacy && !isGithubUrl(downloadUrlLegacy)) {
            download = downloadUrlLegacy;
        }

        const resolvedGithub = github || (isGithubUrl(downloadUrlLegacy) ? downloadUrlLegacy : null);

        return {
            id: toCleanString(project.id),
            title: toCleanString(project.title) || 'Untitled Project',
            description: toCleanString(project.description) || 'No description was provided for this project yet.',
            category: resolveCategoryLabel(project.category),
            thumbnail: normalizeUrl(firstDefined(project, ['thumbnail', 'thumbnail_url', 'image_url'])) || FALLBACK_IMAGE,
            techStack: normalizeTechStack(project.tech_stack),
            github,
            demo,
            download,
            rawGithub: resolvedGithub
        };
    }

    function renderProject(project) {
        applyThumbnailScale();

        dom.thumbnail.src = project.thumbnail;
        dom.thumbnail.alt = `${project.title} thumbnail`;
        dom.thumbnail.onerror = () => {
            dom.thumbnail.src = FALLBACK_IMAGE;
        };

        dom.title.textContent = project.title;
        dom.category.textContent = project.category;

    updateDownloadBadge(project);

        dom.description.innerHTML = renderMarkdown(project.description);

        renderTechStack(project.techStack);
        renderActions(project);
        renderDemoPreview(project.demo);

        dom.loading.style.display = 'none';
        dom.errorBox.style.display = 'none';
        dom.content.style.display = 'block';

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }

    function renderTechStack(techStack) {
        if (!Array.isArray(techStack) || techStack.length === 0) {
            dom.techStack.innerHTML = '<span class="tech-tag">Updating</span>';
            return;
        }

        dom.techStack.innerHTML = techStack.map((item) => {
            return `<span class="tech-tag">${escapeHtml(item)}</span>`;
        }).join('');
    }

    function renderActions(project) {
        const buttons = [];

        if (project.demo) {
            buttons.push(createActionLink({
                href: project.demo,
                label: 'View Demo',
                icon: 'play-circle',
                className: 'btn btn-primary'
            }));
        }

        if (project.download) {
            const downloadButton = createActionLink({
                href: project.download,
                label: 'Download',
                icon: 'download',
                className: 'btn btn-primary'
            });

            downloadButton.addEventListener('click', () => {
                if (window.LabDevGaMo && typeof window.LabDevGaMo.incrementDownload === 'function' && project.id) {
                    window.LabDevGaMo.incrementDownload(project.id).catch(() => {
                        // Keep UX smooth even if download counter fails.
                    });
                }
            });

            buttons.push(downloadButton);
        }

        if (project.rawGithub && isGithubUrl(project.rawGithub)) {
            buttons.push(createActionLink({
                href: project.rawGithub,
                label: 'View on GitHub',
                icon: 'github',
                className: 'btn btn-outline'
            }));
        }

        if (buttons.length === 0) {
            dom.actions.innerHTML = '<p class="detail-muted">No action links provided for this project yet.</p>';
            return;
        }

        dom.actions.innerHTML = '';
        buttons.forEach((button) => {
            dom.actions.appendChild(button);
        });
    }

    function updateDownloadBadge(project) {
        if (!dom.badge) return;

        if (project.download) {
            dom.badge.textContent = 'Free Download';
            dom.badge.classList.remove('is-access');
            dom.badge.classList.add('is-download');
            return;
        }

        if (project.demo || project.rawGithub) {
            dom.badge.textContent = 'Open Access';
            dom.badge.classList.remove('is-download');
            dom.badge.classList.add('is-access');
            return;
        }

        dom.badge.textContent = 'Updating';
        dom.badge.classList.remove('is-download');
        dom.badge.classList.remove('is-access');
    }

    function renderDemoPreview(demoUrl) {
        if (!demoUrl) {
            dom.demoCard.style.display = 'none';
            dom.demoContainer.innerHTML = '';
            return;
        }

        const embed = toVideoEmbed(demoUrl);

        if (!embed) {
            dom.demoCard.style.display = 'none';
            dom.demoContainer.innerHTML = '';
            return;
        }

        dom.demoCard.style.display = 'block';

        if (embed.type === 'video') {
            dom.demoContainer.innerHTML = `
                <video controls preload="metadata" class="detail-video-player">
                    <source src="${escapeHtml(embed.src)}">
                    Your browser does not support HTML5 video.
                </video>
            `;
            return;
        }

        dom.demoContainer.innerHTML = `
            <iframe
                src="${escapeHtml(embed.src)}"
                title="Video Demo"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowfullscreen
                loading="lazy"
            ></iframe>
        `;
    }

    function toVideoEmbed(url) {
        const normalized = normalizeUrl(url);
        if (!normalized) return null;

        const lower = normalized.toLowerCase();

        if (lower.includes('youtube.com/watch')) {
            const parsed = new URL(normalized);
            const videoId = parsed.searchParams.get('v');
            if (!videoId) return null;
            return { type: 'iframe', src: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}` };
        }

        if (lower.includes('youtu.be/')) {
            const parsed = new URL(normalized);
            const videoId = parsed.pathname.replace('/', '').trim();
            if (!videoId) return null;
            return { type: 'iframe', src: `https://www.youtube.com/embed/${encodeURIComponent(videoId)}` };
        }

        if (lower.includes('vimeo.com/')) {
            const parsed = new URL(normalized);
            const segments = parsed.pathname.split('/').filter(Boolean);
            const videoId = segments.length > 0 ? segments[segments.length - 1] : '';
            if (!videoId) return null;
            return { type: 'iframe', src: `https://player.vimeo.com/video/${encodeURIComponent(videoId)}` };
        }

        if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(normalized)) {
            return { type: 'video', src: normalized };
        }

        return null;
    }

    function createActionLink({ href, label, icon, className }) {
        const anchor = document.createElement('a');
        anchor.href = href;
        anchor.target = '_blank';
        anchor.rel = 'noopener noreferrer';
        anchor.className = className;

        anchor.innerHTML = `
            <i data-lucide="${icon}"></i>
            ${escapeHtml(label)}
        `;

        return anchor;
    }

    function applyThumbnailScale() {
        const frame = dom.thumbnail ? dom.thumbnail.closest('.product-thumbnail-frame') : null;
        if (!frame) return;

        // Keep thumbnail rendering consistent with legacy deployed site ratio.
        frame.style.aspectRatio = '16 / 9';
    }

    function showError(message) {
        dom.loading.style.display = 'none';
        dom.content.style.display = 'none';
        dom.errorText.textContent = message;
        dom.errorBox.style.display = 'block';

        if (typeof lucide !== 'undefined') {
            lucide.createIcons();
        }
    }

    function renderMarkdown(text) {
        if (!text) return '<p>No description available.</p>';

        const safe = escapeHtml(text);
        const withInline = safe
            .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
            .replace(/\*(.+?)\*/g, '<em>$1</em>')
            .replace(/`(.+?)`/g, '<code>$1</code>')
            .replace(/\[(.+?)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>');

        const blocks = withInline.split(/\n{2,}/).map((block) => {
            const lines = block.split('\n').map((line) => line.trim()).filter(Boolean);
            if (lines.length === 0) return '';

            const allBullets = lines.every((line) => line.startsWith('- '));
            if (allBullets) {
                const items = lines.map((line) => `<li>${line.slice(2).trim()}</li>`).join('');
                return `<ul>${items}</ul>`;
            }

            return `<p>${lines.join('<br>')}</p>`;
        });

        return blocks.filter(Boolean).join('');
    }

    function firstDefined(source, keys) {
        for (const key of keys) {
            const value = toCleanString(source[key]);
            if (value) {
                return value;
            }
        }
        return '';
    }

    function normalizeTechStack(techStack) {
        if (Array.isArray(techStack)) {
            return techStack
                .map((item) => toCleanString(item))
                .filter(Boolean);
        }

        if (typeof techStack === 'string') {
            return techStack
                .split(',')
                .map((item) => toCleanString(item))
                .filter(Boolean);
        }

        return [];
    }

    function resolveCategoryLabel(category) {
        const value = toCleanString(category);
        const categoryLabels = {
            Game: 'Games',
            'Web-Tools': 'Web',
            OpenSource: 'Open-Source'
        };

        return categoryLabels[value] || value || 'Uncategorized';
    }

    function normalizeUrl(url) {
        const value = toCleanString(url);
        if (!value) return '';

        if (/^https?:\/\//i.test(value)) {
            return value;
        }

        if (value.startsWith('//')) {
            return `https:${value}`;
        }

        if (/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}(\/.*)?$/.test(value)) {
            return `https://${value}`;
        }

        return value;
    }

    function isGithubUrl(url) {
        return /github\.com/i.test(toCleanString(url));
    }

    function toCleanString(value) {
        return String(value || '').trim();
    }

    function escapeHtml(text) {
        const div = document.createElement('div');
        div.textContent = String(text || '');
        return div.innerHTML;
    }
})();
