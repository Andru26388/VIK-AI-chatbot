document.addEventListener('DOMContentLoaded', () => {
    
    // Login Logic
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            
            const btnText = document.querySelector('.btn-text');
            const loader = document.querySelector('.loader');
            const signInBtn = document.getElementById('signInBtn');

            // Show loading state
            btnText.classList.add('hidden');
            loader.classList.remove('hidden');
            signInBtn.disabled = true;

            // Simulate API Call / Auth check
            setTimeout(() => {
                // Route to chat interface
                window.location.href = 'chat.html';
            }, 1500); // 1.5s delay to show off the loader animation
        });
    }

    // Logout Logic
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            window.location.href = 'index.html';
        });
    }

    // Animate mock chart bars on dashboard load
    const bars = document.querySelectorAll('.mock-chart .bar');
    if (bars.length > 0) {
        bars.forEach(bar => {
            const targetHeight = bar.style.height;
            bar.style.height = '0%';
            setTimeout(() => {
                bar.style.height = targetHeight;
            }, 100);
        });
    }
});
