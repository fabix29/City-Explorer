import { useEffect, useState } from 'react';
import { getDestinatii, postDestinatie, patchVizitat, stergeDestinatie } from './api/destinatii.js';
import { getNevizitate, totalZile } from './utils/destinatii.js';
import { citesteSesiune, scrieSesiune, stergeSesiune } from './sesiune.js';

import Rezumat from './components/Rezumat.jsx';
import FormularDestinatie from './components/FormularDestinatie.jsx';
import Cautare from './components/Cautare.jsx';
import ListaDestinatii from './components/ListaDestinatii.jsx';
import BaraCont from './components/BaraCont.jsx';
import PaginaAutentificare from './components/PaginaAutentificare.jsx';
import './App.css';
import PanouStatistici from './components/PanouStatistici.jsx';

// Transformă o eroare de la server într-un mesaj pentru utilizator.
function explica(error) {
  if (error.message.includes('401')) {
    return 'Serverul a refuzat operația: sesiunea nu este valabilă.';
  }
  return `Operația nu a reușit: ${error.message}`;
}

export default function App() {
  // Sesiunea se citește din localStorage la pornire (forma cu funcție, nu citesteSesiune()).
  const [sesiune, setSesiune] = useState(citesteSesiune);

  const [destinatii, setDestinatii] = useState([]);
  const [incarcare, setIncarcare] = useState(true);
  const [eroare, setEroare] = useState(null);
  const [seTrimite, setSeTrimite] = useState(false);
  const [textCautare, setTextCautare] = useState('');
  // A doua stare de eroare: pentru operații (adăugare, marcare, ștergere), separată de cea a listei.
  const [mesajOperatie, setMesajOperatie] = useState(null);

  useEffect(() => {
    async function incarcaDate() {
      try {
        const date = await getDestinatii();
        setDestinatii(date);
      } catch (err) {
        setEroare(err.message);
      } finally {
        setIncarcare(false);
      }
    }
    incarcaDate();
  }, []);

  function handleIntrare(token, email) {
    const noua = { rol: 'utilizator', email, token };
    scrieSesiune(noua);
    setSesiune(noua);
    setMesajOperatie(null);
  }

  function handleVizitator() {
    const noua = { rol: 'vizitator' };
    scrieSesiune(noua);
    setSesiune(noua);
    setMesajOperatie(null);
  }

  function handleIesire() {
    stergeSesiune();
    setSesiune(null);
    setMesajOperatie(null);
  }

  const handleToggle = async (id) => {
    const cardCurent = destinatii.find((d) => d.id === id);
    if (!cardCurent) return;

    try {
      const salvata = await patchVizitat(id, !cardCurent.vizitat, sesiune.token);
      setDestinatii((curent) => curent.map((d) => (d.id === id ? salvata : d)));
      setMesajOperatie(null);
    } catch (err) {
      setMesajOperatie(explica(err));
    }
  };

  const handleAdd = async (nouaDestinatie) => {
    try {
      setSeTrimite(true);
      const salvata = await postDestinatie(nouaDestinatie, sesiune.token);
      setDestinatii((curent) => [...curent, salvata]);
      setMesajOperatie(null);
    } catch (err) {
      setMesajOperatie(explica(err));
    } finally {
      setSeTrimite(false);
    }
  };

  // Scoate destinația din listă numai după ce serverul a confirmat (204).
  const handleSterge = async (id) => {
    try {
      await stergeDestinatie(id, sesiune.token);
      setDestinatii((curent) => curent.filter((d) => d.id !== id));
      setMesajOperatie(null);
    } catch (err) {
      setMesajOperatie(explica(err));
    }
  };

  // Întoarcerea devreme se scrie DUPĂ toate hook-urile (useState / useEffect), nu înaintea lor.
  if (!sesiune) {
    return <PaginaAutentificare onIntrare={handleIntrare} onVizitator={handleVizitator} />;
  }

  // Se calculează la fiecare randare, nu o singură dată în afara ei.
  const autentificat = sesiune.rol === 'utilizator';

  const text = textCautare.trim().toLowerCase();
  const afisate = destinatii.filter(
    (d) =>
      d.oras.toLowerCase().includes(text) ||
      d.tara.toLowerCase().includes(text)
  );

  const nevizitate = getNevizitate(destinatii);
  const zileTotal = totalZile(nevizitate);

  return (
    <main>
      <h1>City Explorer</h1>

      <BaraCont sesiune={sesiune} onIesire={handleIesire} />

      {mesajOperatie && <p className="stare eroare">{mesajOperatie}</p>}

      {incarcare && <p className="stare">Se încarcă destinațiile...</p>}
      {eroare && <p className="stare eroare">Nu am putut încărca datele: {eroare}</p>}

      {!incarcare && !eroare && (
        <>
          <Rezumat
            total={destinatii.length}
            nevizitate={nevizitate.length}
            zile={zileTotal}
          />

          {autentificat ? (
            <FormularDestinatie onAdd={handleAdd} seTrimite={seTrimite} />
          ) : (
            <p className="doar-citire">
              Ești vizitator. Intră în cont ca să adaugi, să marchezi sau să ștergi destinații.
            </p>
          )}

          <Cautare valoare={textCautare} onChange={setTextCautare} />
          <ListaDestinatii
            destinatii={destinatii}
            afisate={afisate}
            textCautare={textCautare}
            onToggle={handleToggle}
            onSterge={handleSterge}
            autentificat={autentificat}
          />
        </>
      )}
      <PanouStatistici />
    </main>
  );
}