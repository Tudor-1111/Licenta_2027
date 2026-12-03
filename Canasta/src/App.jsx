import React, { useState, useEffect } from 'react';
import { initializeazaJoc, tragePiesaDinSac, punctajFormatii, executaEtalare, actualizeazaJucator,
    incheieTura, incheieRunda, verificaSfarsitRunda, incepeRundaNoua } from './logic/Joc.js';
import { PiesaBoard } from './components/PiesaBoard.jsx';
import { DndContext } from '@dnd-kit/core';
import { ZonaDecartare } from './components/ZonaDecartare.jsx';
import { DragOverlay } from '@dnd-kit/core';
import { SlotTabla } from './components/SlotTabla.jsx';

import './App.css';

const IDX = 0;


function App() {
    const [stareJoc, setStareJoc]=useState(initializeazaJoc());
    const [idPiesaActiva, setIdPiesaActiva] = useState(null);

    const [mesaj, setMesaj] = useState('');
    const afiseazaMesaj = (text) => setMesaj({ text: text, id: Date.now() });

    const jucator = stareJoc.jucatori[IDX];
    const esteTuraMea = stareJoc.jucatorCurent === IDX;
    const pot_trage = esteTuraMea && stareJoc.faza === 'trage';
    const pot_actiona = esteTuraMea && stareJoc.faza === 'actiune';
    const rundaInCurs = stareJoc.status === 'in_curs';

    useEffect(() => {
    if (!mesaj) return;
        const timer = setTimeout(() => setMesaj(null), 3000);   // 3000 ms = 3 secunde
        return () => clearTimeout(timer);
    }, [mesaj]);

    const handleTragePiesa = () => {
        if (stareJoc.status === 'terminata') return;

        if (!pot_trage){
            afiseazaMesaj(esteTuraMea ? 'Ai tras deja o piesa. poti etala sau decarta ' : 'Nu este tura ta' )
            return;
        } 

        setMesaj(null);
        const rez = tragePiesaDinSac(jucator.tabla, stareJoc.sac);

        console.log(`Jucator 1 a tras: ${stareJoc.sac[0].valoare} ${stareJoc.sac[0].culoare ?? ''}`);
        setStareJoc({
            ...actualizeazaJucator(stareJoc, IDX, { tabla: rez.tablaJucator }),
            sac: rez.sac,
            faza: 'actiune'
        });
    };

    const handleDragStart = (event) => {
        setIdPiesaActiva(event.active.id);
    };  

    const handleDragEnd = (event) => {
        setIdPiesaActiva(null);
        if (!rundaInCurs) return;

        const { active, over } = event;
        if (!over) return;

        const indexVechi = jucator.tabla.findIndex(p => p && p.id === active.id);
        if (indexVechi === -1) return;

        if (String(over.id).startsWith('slot-')) {
            const indexNou = parseInt(over.id.replace('slot-', ''));
            const copieTabla = [...jucator.tabla];
            [copieTabla[indexVechi], copieTabla[indexNou]] = [copieTabla[indexNou], copieTabla[indexVechi]];
            setStareJoc(actualizeazaJucator(stareJoc, IDX, { tabla: copieTabla }));
        }
        else if (over.id === 'zona-decartare') {
            if (!pot_actiona) {
                afiseazaMesaj('Trebuie sa tragi o piesa mai intai')
                return;
            }

            setMesaj(null);
            const piesaAruncata = jucator.tabla[indexVechi];
            const copieTabla = [...jucator.tabla];
            copieTabla[indexVechi] = null;

            const dupaDecartare = {
                ...actualizeazaJucator(stareJoc, IDX, { tabla: copieTabla }),
                gramadaDecartare: [...stareJoc.gramadaDecartare, piesaAruncata]
            };

            console.log(`Jucator 1 a decartat: ${piesaAruncata.valoare} ${piesaAruncata.culoare ?? ''}`);
            setStareJoc(incheieTura(dupaDecartare));
        }
    };

    const handleEtaleaza = () => {
        if (!pot_actiona) {
            afiseazaMesaj(esteTuraMea ? 'Trebuie sa tragi mai intai o piesa' : 'Nu este tura ta');
            return;
        }
        const rezultat = executaEtalare(stareJoc, IDX);
        if (rezultat.eroare) 
            afiseazaMesaj(rezultat.eroare);
        else
        {
            setMesaj(null); 
            setStareJoc(verificaSfarsitRunda(rezultat.stareNoua, IDX));
        }
    };

    const formatiiValide = punctajFormatii(jucator.tabla);

    return (
        <DndContext onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        <div className="masa-joc-container">
            <h1>Masa de Joc - Canasta</h1>
            <p>Piese ramase in sac: {stareJoc.sac.length}</p>
            <h2>Gramada decartare</h2>
            <ZonaDecartare 
                piesaDinTop={stareJoc.gramadaDecartare.length > 0 ? stareJoc.gramadaDecartare.at(-1) : null} 
            />
            <div className="panou-control">
                <p>Scor etalat: <strong>{jucator.scor} pct</strong></p>
                <button onClick={handleTragePiesa} className={`buton-etaleaza ${pot_trage ? 'activ' : 'dezactivat'}`}> Trage Piesa</button>
                <button onClick={handleEtaleaza} className={`buton-etaleaza ${pot_actiona ? 'activ' : 'dezactivat'}`}>Etaleaza Formatii</button>
                
            </div>

            <h2>Masa de Etalare (Formatii coborate)</h2>
            <div className="zona-etalare">
                {jucator.etalate.length === 0 ? (
                    <p className="text-gol">Nicio formatie etalata inca (minim 50 pct pentru deschidere)</p>
                ) : (
                    jucator.etalate.map((grup, indexGrup) => (
                        <div key={`grup-${indexGrup}`} className="grup-etalat">
                            {grup.map(piesa => (
                                <PiesaBoard key={piesa.id} piesa={piesa} blocata={true} />
                            ))}
                        </div>
                    ))
                )}
            </div>
            <h2>Piesele tale</h2>
            <div className="masa-joc">
                {jucator.tabla.map((piesa, index) => {
                    // Calculam coordonatele fixe pentru fiecare casuta
                    const randSlot = Math.floor(index / 20) + 1;
                    const colSlot = (index % 20) + 1;

                    return (
                        <SlotTabla 
                            key={`slot-${index}`} 
                            id={`slot-${index}`}
                            style={{ gridRow: randSlot, gridColumn: colSlot }}
                        >
                            {piesa ? (
                                <PiesaBoard piesa={piesa} />
                            ) : null}
                        </SlotTabla>
                    );
                })}
                {formatiiValide.map((formatie, i) => {
                    // Calculam exact pe ce rand si intre ce coloane trebuie sa intindem linia
                    // Coloanele in CSS Grid incep de la 1, deci adaugam + 1
                    const randul = Math.floor(formatie.indexStart / 20) + 1; 
                    const colStart = (formatie.indexStart % 20) + 1;
                    const colEnd = colStart + formatie.lungime;

                    return (
                        <div 
                            key={`linie-scor-${i}`} 
                            className="linie-scor-formatie"
                            style={{
                                gridRow: randul,
                                gridColumn: `${colStart} / ${colEnd}`
                            }}
                        >
                            <div className="text-scor">+{formatie.puncte} pct</div>
                        </div>
                    );
                })}
                
            </div>
            {mesaj && <p className="mesaj-joc">{mesaj.text}</p>}

            {stareJoc.status==='terminata' && (
                <div className="rezultat-runda">
                    <h2>Runda {stareJoc.runda} s-a încheiat</h2>
                    <p>
                        {stareJoc.rezultatRunda.castigator === null
                            ? 'Sacul s-a golit.'
                            : stareJoc.rezultatRunda.castigator === IDX
                                ? 'Ai închis runda!'
                                : 'Adversarul a închis runda.'}
                    </p>
                    <table>
                        <thead>
                            <tr><th></th><th>Etalat</th><th>Rămase</th><th>Bonus</th><th>Runda</th><th>Total joc</th></tr>
                        </thead>
                        <tbody>
                            {stareJoc.rezultatRunda.detalii.map((d, i) => (
                                <tr key={i}>
                                    <td>{i === IDX ? 'Tu' : `Bot ${i}`}</td>
                                    <td>{d.etalat}</td>
                                    <td>-{d.ramase}</td>
                                    <td>{d.bonus}</td>
                                    <td><strong>{d.total}</strong></td>
                                    <td>{stareJoc.jucatori[i].scorTotal}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                    <button onClick={() => setStareJoc(incepeRundaNoua(stareJoc))}>Runda următoare</button>
                </div>
            )}
        </div>
        <DragOverlay>
            {idPiesaActiva && jucator.tabla.find(p => p && p.id === idPiesaActiva) ? (
                <PiesaBoard 
                    piesa={jucator.tabla.find(p => p && p.id === idPiesaActiva)} 
                    inOverlay={true} 
                />
            ) : null}
        </DragOverlay>
        </DndContext>
    );
}

export default App;