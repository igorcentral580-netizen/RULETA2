// Cole a sua URL correta do Web App aqui (terminada em /exec)
const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbw3EPOV97sP_9-Fyz_ZiBnNRsI9zu8PWGFukF-WO-gKx1a-6hLVIH6BSn_wskt_7RspkA/exec'; 

document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('participationForm');
  const registerScreen = document.getElementById('registerScreen');
  const wheelScreen = document.getElementById('wheelScreen');
  const resultScreen = document.getElementById('resultScreen');
  const errorMessage = document.getElementById('errorMessage');
  
  const canvas = document.getElementById('wheelCanvas');
  const ctx = canvas.getContext('2d');

  let usuarioEmail = '';
  // 'No ganaste nada' adicionado apenas visualmente
  let wheelPremios = [
    { nombre: '100% Deportes', color: '#f39c12' },
    { nombre: '20% Casino', color: '#e74c3c' },
    { nombre: '80 Giros', color: '#3498db' },
    { nombre: '5% Telegram', color: '#2ecc71' },
    { nombre: 'No ganaste nada', color: '#7f8c8d' }
  ];

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    errorMessage.textContent = '';

    const nombreInput = document.getElementById('nombre');
    const emailInput = document.getElementById('email');
    const mayor18Checkbox = document.getElementById('mayor18');

    if (!nombreInput || !emailInput || !mayor18Checkbox) {
      errorMessage.textContent = 'Error en los elementos del formulario.';
      return;
    }

    const nombre = nombreInput.value.trim();
    const email = emailInput.value.trim();
    const mayor18 = mayor18Checkbox.checked;

    if (!mayor18) {
      errorMessage.textContent = 'Debes confirmar que sos mayor de 18 años.';
      return;
    }

    const submitButton = document.getElementById('startButton');
    submitButton.disabled = true;
    submitButton.textContent = 'REGISTRANDO...';

    try {
      const response = await fetch(SCRIPT_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify({
          action: 'registrar',
          nombre: nombre,
          email: email,
          mayor18: mayor18,
          userAgent: navigator.userAgent,
          dispositivo: /Mobi|Android/i.test(navigator.userAgent) ? 'Móvil' : 'Desktop'
        })
      });

      const data = await response.json();
      if (!data.success) throw new Error(data.error || 'Error al registrar.');

      usuarioEmail = data.email;

      registerScreen.classList.add('hidden');
      wheelScreen.classList.remove('hidden');
      desenharRoleta(0);
      criarBotaoGirar();

    } catch (error) {
      console.error(error);
      errorMessage.textContent = error.message || 'Error de conexión con el servidor.';
      submitButton.disabled = false;
      submitButton.textContent = 'GIRAR LA RULETA';
    }
  });

  function criarBotaoGirar() {
    if (document.getElementById('spinActionButton')) return;
    
    const btn = document.createElement('button');
    btn.id = 'spinActionButton';
    btn.textContent = '¡GIRAR AHORA!';
    btn.style.cssText = 'display:block; margin: 20px auto; padding: 15px 30px; background: #f39c12; color: #fff; font-size: 18px; font-weight: bold; border: none; border-radius: 8px; cursor: pointer;';
    
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = 'GIRANDO...';

      try {
        const response = await fetch(SCRIPT_URL, {
          method: 'POST',
          headers: { 'Content-Type': 'text/plain;charset=utf-8' },
          body: JSON.stringify({ action: 'girar', email: usuarioEmail })
        });

        const data = await response.json();
        if (!data.success) throw new Error(data.error || 'Error al sortear premio.');

        girarRoletaAnimacao(data.premio, () => {
          wheelScreen.classList.add('hidden');
          resultScreen.classList.remove('hidden');

          document.getElementById('resultTitle').textContent = data.premio.nombre;
          document.getElementById('resultDescription').textContent = data.premio.descripcion;

          const whatsappBtn = document.getElementById('whatsappButton');
          whatsappBtn.href = `https://wa.me/5491162699025?text=${encodeURIComponent(data.whatsappMessage)}`;
        });

      } catch (err) {
        alert(err.message);
        btn.disabled = false;
        btn.textContent = '¡GIRAR AHORA!';
      }
    });

    wheelScreen.appendChild(btn);
  }

  function desenharRoleta(anguloAtual = 0) {
    const centroX = canvas.width / 2;
    const centroY = canvas.height / 2;
    const raio = canvas.width / 2 - 20;
    const totalSlices = wheelPremios.length;
    const anguloPorSlice = (2 * Math.PI) / totalSlices;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    wheelPremios.forEach((premio, i) => {
      const inicioAngulo = anguloAtual + i * anguloPorSlice;
      const fimAngulo = inicioAngulo + anguloPorSlice;

      ctx.beginPath();
      ctx.moveTo(centroX, centroY);
      ctx.arc(centroX, centroY, raio, inicioAngulo, fimAngulo);
      ctx.closePath();

      ctx.fillStyle = premio.color;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.save();
      ctx.translate(centroX, centroY);
      ctx.rotate(inicioAngulo + anguloPorSlice / 2);
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ffffff';
      
      // Fonte maior e mais destacada
      ctx.font = 'bold 22px Arial'; 
      ctx.fillText(premio.nombre, raio - 30, 8);
      
      ctx.restore();
    });
  }

  function girarRoletaAnimacao(premioSorteado, callback) {
    let indexPremio = wheelPremios.findIndex(p => p.nombre.toLowerCase() === premioSorteado.nombre.toLowerCase());
    if (indexPremio === -1) indexPremio = 0;

    const totalSlices = wheelPremios.length;
    const anguloPorSlice = (2 * Math.PI) / totalSlices;
    const voltasCompletas = 6;
    
    const anguloCentroFatia = indexPremio * anguloPorSlice + (anguloPorSlice / 2);
    const anguloDestino = (voltasCompletas * 2 * Math.PI) - anguloCentroFatia - (Math.PI / 2);

    let inicioTempo = null;
    const duracao = 4000;

    function animar(tempoAtual) {
      if (!inicioTempo) inicioTempo = tempoAtual;
      const progresso = Math.min((tempoAtual - inicioTempo) / duracao, 1);
      const easeOut = 1 - Math.pow(1 - progresso, 3);
      
      const anguloAtual = easeOut * anguloDestino;
      desenharRoleta(anguloAtual);

      if (progresso < 1) {
        requestAnimationFrame(animar);
      } else {
        setTimeout(callback, 500);
      }
    }
    requestAnimationFrame(animar);
  }
});