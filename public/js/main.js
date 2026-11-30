// Main JavaScript file for Secret Santa app

document.addEventListener('DOMContentLoaded', () => {
    const messages = document.querySelectorAll('.message');
    messages.forEach(message => {
        if (message.textContent.trim()) {
            setTimeout(() => {
                message.style.opacity = '0';
                message.style.transition = 'opacity 0.5s';
                setTimeout(() => {
                    message.remove();
                }, 500);
            }, 5000);
        }
    });

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                target.scrollIntoView({
                    behavior: 'smooth',
                    block: 'start'
                });
            }
        });
    });

    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
        const snowfall = document.createElement('div');
        snowfall.className = 'snowfall';
        snowfall.setAttribute('aria-hidden', 'true');

        const flakeCount = Math.min(48, Math.max(24, Math.floor(window.innerWidth / 28)));
        for (let index = 0; index < flakeCount; index += 1) {
            const flake = document.createElement('span');
            const duration = 10 + Math.random() * 12;
            flake.className = 'snowflake';
            flake.textContent = ['❄', '❅', '❆'][index % 3];
            flake.style.left = `${Math.random() * 100}%`;
            flake.style.setProperty('--snow-duration', `${duration}s`);
            flake.style.setProperty('--snow-delay', `${-Math.random() * duration}s`);
            flake.style.setProperty('--snow-drift-mid', `${Math.random() * 100 - 50}px`);
            flake.style.setProperty('--snow-drift-end', `${Math.random() * 180 - 90}px`);
            flake.style.setProperty('--snow-size', `${10 + Math.random() * 12}px`);
            flake.style.setProperty('--snow-opacity', `${0.35 + Math.random() * 0.55}`);
            snowfall.appendChild(flake);
        }
        document.body.appendChild(snowfall);
    }

    const musicButton = document.createElement('button');
    musicButton.type = 'button';
    musicButton.className = 'music-toggle';
    musicButton.textContent = '♫ Увімкнути Jingle Bells';
    musicButton.setAttribute('aria-label', 'Увімкнути музику Jingle Bells');
    musicButton.setAttribute('aria-pressed', 'false');
    const musicHost = document.querySelector('.header-actions') || document.querySelector('.auth-card') || document.body;
    musicHost.appendChild(musicButton);

    const song = new Audio('/jingle-bells.mp3');
    song.loop = true;
    song.preload = 'none';
    let isPlaying = false;

    musicButton.addEventListener('click', async () => {
        if (isPlaying) {
            song.pause();
            isPlaying = false;
            musicButton.classList.remove('is-playing');
            musicButton.textContent = '♫ Увімкнути Jingle Bells';
            musicButton.setAttribute('aria-label', 'Увімкнути музику Jingle Bells');
            musicButton.setAttribute('aria-pressed', 'false');
            return;
        }

        musicButton.disabled = true;
        try {
            await song.play();
            isPlaying = true;
            musicButton.classList.add('is-playing');
            musicButton.textContent = '♫ Вимкнути Jingle Bells';
            musicButton.setAttribute('aria-label', 'Вимкнути музику Jingle Bells');
            musicButton.setAttribute('aria-pressed', 'true');
        } catch (error) {
            console.error('Could not play the Jingle Bells audio file:', error);
            musicButton.textContent = '♫ Не вдалося відтворити пісню';
            musicButton.setAttribute('aria-label', 'Не вдалося відтворити пісню');
        } finally {
            musicButton.disabled = false;
        }
    });
});

