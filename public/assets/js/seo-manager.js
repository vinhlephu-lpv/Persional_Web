/**
 * SEO Meta Tag Manager for Dynamic Content
 * Updates page meta tags when SPA route changes
 */

const SEOManager = {
    /**
     * Update page meta tags for a project/product
     */
    updateProductMeta(product) {
        // Title
        document.title = `${product.title} - LabDevGaMo`;

        // Meta Description
        const description = product.description || `Discover ${product.title} on LabDevGaMo`;
        this.setMetaTag('description', description);

        // Canonical URL
        const canonicalUrl = `https://labdevgamo.web.app/product/${encodeURIComponent(product.id)}`;
        this.setCanonical(canonicalUrl);

        // Open Graph
        this.setOGTags({
            title: `${product.title} - LabDevGaMo`,
            description: description,
            url: canonicalUrl,
            image: product.thumbnail_url || 'https://labdevgamo.web.app/favicon.svg',
            type: 'website'
        });

        // Twitter Card
        this.setTwitterTags({
            title: `${product.title} - LabDevGaMo`,
            description: description,
            image: product.thumbnail_url || 'https://labdevgamo.web.app/favicon.svg'
        });

        // Schema.org Product
        this.setProductSchema(product);
    },

    /**
     * Reset to homepage meta tags
     */
    resetHomeMeta() {
        document.title = 'LabDevGaMo - Where code turns into solutions!';
        this.setMetaTag('description', 'Discover useful apps, tools, games, web projects, and open-source software built by Dev Ga Mo.');
        this.setCanonical('https://labdevgamo.web.app/');
        this.setOGTags({
            title: 'LabDevGaMo - Apps, Tools, Games, and Open-Source Projects',
            description: 'Discover useful apps, tools, games, web projects, and open-source software built by Dev Ga Mo.',
            url: 'https://labdevgamo.web.app/',
            image: 'https://labdevgamo.web.app/favicon.svg',
            type: 'website'
        });
    },

    /**
     * Generic meta tag setter
     */
    setMetaTag(name, content) {
        let element = document.querySelector(`meta[name="${name}"]`);
        if (!element) {
            element = document.createElement('meta');
            element.setAttribute('name', name);
            document.head.appendChild(element);
        }
        element.setAttribute('content', content);
    },

    /**
     * Set canonical URL
     */
    setCanonical(url) {
        let canonical = document.querySelector('link[rel="canonical"]');
        if (!canonical) {
            canonical = document.createElement('link');
            canonical.setAttribute('rel', 'canonical');
            document.head.appendChild(canonical);
        }
        canonical.setAttribute('href', url);
    },

    /**
     * Set Open Graph tags
     */
    setOGTags(data) {
        const ogProperties = {
            'og:title': data.title,
            'og:description': data.description,
            'og:url': data.url,
            'og:image': data.image,
            'og:type': data.type || 'website'
        };

        Object.entries(ogProperties).forEach(([property, content]) => {
            let element = document.querySelector(`meta[property="${property}"]`);
            if (!element) {
                element = document.createElement('meta');
                element.setAttribute('property', property);
                document.head.appendChild(element);
            }
            element.setAttribute('content', content);
        });
    },

    /**
     * Set Twitter Card tags
     */
    setTwitterTags(data) {
        const twitterProperties = {
            'twitter:card': 'summary_large_image',
            'twitter:title': data.title,
            'twitter:description': data.description,
            'twitter:image': data.image
        };

        Object.entries(twitterProperties).forEach(([name, content]) => {
            let element = document.querySelector(`meta[name="${name}"]`);
            if (!element) {
                element = document.createElement('meta');
                element.setAttribute('name', name);
                document.head.appendChild(element);
            }
            element.setAttribute('content', content);
        });
    },

    /**
     * Set Product Schema
     */
    setProductSchema(product) {
        let schemaScript = document.getElementById('product-schema');
        if (!schemaScript) {
            schemaScript = document.createElement('script');
            schemaScript.id = 'product-schema';
            schemaScript.type = 'application/ld+json';
            document.head.appendChild(schemaScript);
        }

        const schema = {
            '@context': 'https://schema.org',
            '@type': 'Product',
            'name': product.title,
            'description': product.description || `${product.title} - a great project by Dev Ga Mo`,
            'image': product.thumbnail_url || 'https://labdevgamo.web.app/favicon.svg',
            'url': `https://labdevgamo.web.app/product/${encodeURIComponent(product.id)}`,
            'category': product.category || 'Software',
            'brand': {
                '@type': 'Brand',
                'name': 'LabDevGaMo'
            }
        };

        schemaScript.textContent = JSON.stringify(schema);
    }
};

// Export for use in other modules
if (typeof window !== 'undefined') {
    window.SEOManager = SEOManager;
}
