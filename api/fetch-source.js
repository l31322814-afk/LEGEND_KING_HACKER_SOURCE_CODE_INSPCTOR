export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method not allowed' });
    }

    const { url } = req.body;
    if (!url) {
        return res.status(400).json({ error: 'URL is required' });
    }

    try {
        const response = await fetch(url, {
            headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' }
        });
        
        if (!response.ok) throw new Error(`Target returned status ${response.status}`);
        const htmlText = await response.text();

        const scriptRegex = /<script\s+[^>]*src=["']([^"']+)["']/gi;
        const stylesheetRegex = /<link\s+[^>]*rel=["']stylesheet["'][^>]*href=["']([^"']+)["']/gi;

        let scripts = [];
        let styles = [];
        let match;

        const parsedUrl = new URL(url);
        const baseUrl = parsedUrl.origin;

        let count = 0;
        while ((match = scriptRegex.exec(htmlText)) !== null && count < 3) {
            let scriptUrl = match[1];
            if (!scriptUrl.startsWith('http')) {
                scriptUrl = scriptUrl.startsWith('/') ? `${baseUrl}${scriptUrl}` : `${baseUrl}/${scriptUrl}`;
            }
            try {
                const sRes = await fetch(scriptUrl);
                if (sRes.ok) {
                    const sCode = await sRes.text();
                    scripts.push({ filename: scriptUrl.split('/').pop() || 'script.js', code: sCode.substring(0, 5000) });
                }
            } catch (e) {
                scripts.push({ filename: scriptUrl.split('/').pop(), code: `// Could not load resource live: ${e.message}` });
            }
            count++;
        }

        count = 0;
        while ((match = stylesheetRegex.exec(htmlText)) !== null && count < 3) {
            let cssUrl = match[1];
            if (!cssUrl.startsWith('http')) {
                cssUrl = cssUrl.startsWith('/') ? `${baseUrl}${cssUrl}` : `${baseUrl}/${cssUrl}`;
            }
            try {
                const cRes = await fetch(cssUrl);
                if (cRes.ok) {
                    const cCode = await cRes.text();
                    styles.push({ filename: cssUrl.split('/').pop() || 'style.css', code: cCode.substring(0, 5000) });
                }
            } catch (e) {
                styles.push({ filename: cssUrl.split('/').pop(), code: `/* Could not load resource live: ${e.message} */` });
            }
            count++;
        }

        return res.status(200).json({
            html: htmlText,
            scripts: scripts,
            styles: styles,
            endpoints: [`${baseUrl}/api/v1`, `${baseUrl}/assets`],
            leaks: []
        });

    } catch (error) {
        return res.status(500).json({ error: `Server failed to extract source: ${error.message}` });
    }
              }
