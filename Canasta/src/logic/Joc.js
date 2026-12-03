import { genereazaSac, amestecaSac } from "../models/Sac";

export function initializeazaJoc(nrJucatori = 2)
{
    let sac = genereazaSac();
    sac = amestecaSac(sac);

    const jucatori = [];
    for (let i = 0; i < nrJucatori; i++)
    {
        const tabla = sac.splice(0, 15);
        while (tabla.length < 40) tabla.push(null);

        jucatori.push({
            tabla: tabla,
            etalate: [],
            scor: 0,
            scorTotal: 0,          
            areDeschidere: false,
            tip: i === 0 ? 'om' : 'bot'
        });
    }

    const gramadaDecartare = sac.splice(0, 1);

    return {
        sac: sac,
        gramadaDecartare: gramadaDecartare,
        jucatori: jucatori,
        jucatorCurent: 0,
        faza: 'trage',
        status: 'in_curs',
        runda: 1,          
        rezultatRunda: null
    };
}

export function tragePiesaDinSac(tablaJucator, sac)
{
    if (sac.length === 0) {
        return { tablaJucator: tablaJucator, sac: sac };
    }

    const piesaTrasa=sac[0];
    const sacNou=sac.slice(1);
    let tablaNoua=[...tablaJucator];

    const primulIndexLiber = tablaNoua.findIndex((slot) => slot === null);

    if (primulIndexLiber !== -1) {
        tablaNoua[primulIndexLiber] = piesaTrasa;
    } else {
        tablaNoua.push(piesaTrasa);
    }

    return {
        tablaJucator: tablaNoua,
        sac: sacNou 
    };
}


export function valideazaEtalare (pieseDeEtalat)
{
    if (pieseDeEtalat.length<3) return false;

    let countNormale=0;
    let primaPiesaNormala=null;
    for (const piesa of pieseDeEtalat)
    {
        if (piesa.valoare!='Joly' && piesa.valoare!=2)
        {
            countNormale++;
            if (primaPiesaNormala===null)
                primaPiesaNormala=piesa; 
            else if (primaPiesaNormala.valoare!=piesa.valoare) return false;
        }
    }

    if (countNormale<2) return false;
    if (pieseDeEtalat.length-countNormale>3) return false;

    return true;
}

export function calculeazaPunctajEtalare (pieseDeEtalat)
{
    let suma=0;
    for (const piesa of pieseDeEtalat)
        suma+=piesa.puncte
    return suma;
}

export function verificaCanasta(pieseDeEtalat)
{
    if (pieseDeEtalat.length<7) return false;

    for (const piesa of pieseDeEtalat)
        if (piesa.valoare==='Joly' || piesa.valoare===2)
            return "Mixta";
    
    return "Pura";
}

export function punctajFormatii(tabla)
{
    let formatiiGasite = [];
    let formatieCurenta = [];
    let indexStart = null;

    for (let index = 0; index < tabla.length; index++)
    {
        const piesa = tabla[index];

        if (piesa === null)
        {
            // Folosim direct functia ta care stie regulile cu Joly si 2!
            if (valideazaEtalare(formatieCurenta))
            {
                formatiiGasite.push({
                    piese: formatieCurenta,
                    puncte: calculeazaPunctajEtalare(formatieCurenta),
                    indexStart: indexStart,
                    lungime: formatieCurenta.length
                });
            }

            formatieCurenta = [];
        }
        else 
        {
            if (formatieCurenta.length === 0) {
                indexStart = index;
            }
            formatieCurenta.push(piesa);
        }
    }

    // Verificam si la finalul tablei folosind aceeasi functie
    if (valideazaEtalare(formatieCurenta))
    {
        formatiiGasite.push({
            piese: formatieCurenta,
            puncte: calculeazaPunctajEtalare(formatieCurenta),
            indexStart: indexStart,
            lungime: formatieCurenta.length
        });
    }

    return formatiiGasite;
}

export function actualizeazaJucator(stare, idx, modificari)
{
    return {
        ...stare,
        jucatori: stare.jucatori.map((j, i) => i === idx ? { ...j, ...modificari } : j)
    };
}


export function executaEtalare(stare, idx)
{
    const jucator = stare.jucatori[idx];
    const formatiiValide = punctajFormatii(jucator.tabla);

    if (formatiiValide.length === 0)
        return { eroare: "Nu ai nicio formatie valida pe tabla!" };

    let puncteRundaAsta = 0;
    for (const f of formatiiValide) puncteRundaAsta += f.puncte;

    if (!jucator.areDeschidere && puncteRundaAsta < 50)
        return { eroare: `Ai nevoie de minim 50 de puncte pentru prima etalare! (Ai doar ${puncteRundaAsta})` };

    let tablaNoua = [...jucator.tabla];
    let etalateNoi = [...jucator.etalate];

    for (const f of formatiiValide)
    {
        etalateNoi.push(f.piese);
        for (const piesaEtalata of f.piese)
        {
            const i = tablaNoua.findIndex(p => p && p.id === piesaEtalata.id);
            if (i !== -1) tablaNoua[i] = null;
        }
    }

    for (const f of formatiiValide)
        log(`${numeJucator(stare, idx)} a etalat: ${f.piese.map(descrierePiesa).join(', ')} (+${f.puncte} pct)`);

    return {
        stareNoua: actualizeazaJucator(stare, idx, {
            tabla: tablaNoua,
            etalate: etalateNoi,
            scor: jucator.scor + puncteRundaAsta,
            areDeschidere: true
        })
    };
}


//LOGICA TURE

export function urmatorulJucator(stare)
{
    return {
        ...stare,
        jucatorCurent: (stare.jucatorCurent + 1) % stare.jucatori.length,
        faza: 'trage'
    };
}

function finalizeazaTura(stare, idx)
{
    const dupaVerif = verificaSfarsitRunda(stare, idx);
    if (dupaVerif.status === 'terminata') return dupaVerif;

    if (dupaVerif.sac.length === 0) return incheieRunda(dupaVerif, null);

    return urmatorulJucator(stare);
}

export function incheieTura(stare)
{
    let s = finalizeazaTura(stare, stare.jucatorCurent);
    while (s.status === 'in_curs' && s.jucatori[s.jucatorCurent].tip === 'bot')
        s = joacaBot(s, s.jucatorCurent);
    return s;
}

//FAZA DE INCHEIERE A UNEI RUNDE

const BONUS_INCHIDERE = 100; 


export function puncteInMana(tabla)
{
    let suma = 0;
    for (const p of tabla) if (p) suma += p.puncte;
    return suma;
}

export function incheieRunda(stare, idxCastigator)
{
    const detalii = stare.jucatori.map((j, i) => {
        const etalat = j.scor;
        const ramase = puncteInMana(j.tabla);
        const bonus = i === idxCastigator ? BONUS_INCHIDERE : 0;
        return { etalat, ramase, bonus, total: etalat - ramase + bonus };
    });

    log(idxCastigator === null
        ? 'Runda s-a incheiat: in sac nu mai sunt piese'
        : `Runda s-a incheiat: ${numeJucator(stare, idxCastigator)} a ramas fara piese`);
    log('Scor runda: ' + detalii.map((d, i) => `${numeJucator(stare, i)}: ${d.total}`).join(', '));

    return {
        ...stare,
        status: 'terminata',
        jucatori: stare.jucatori.map((j, i) => ({ ...j, scorTotal: j.scorTotal + detalii[i].total })),
        rezultatRunda: { castigator: idxCastigator, detalii }
    };
}


export function verificaSfarsitRunda(stare, idx)
{
    if (stare.jucatori[idx].tabla.every(p => p === null))
        return incheieRunda(stare, idx);
    return stare;
}

export function incepeRundaNoua(stare)
{
    const noua = initializeazaJoc(stare.jucatori.length);
    return {
        ...noua,
        runda: stare.runda + 1,
        jucatori: noua.jucatori.map((j, i) => ({ ...j, scorTotal: stare.jucatori[i].scorTotal }))
    };
}

//METODA AUXILIARA BOT
export function joacaBot(stare, idx)
{
    const rez = tragePiesaDinSac(stare.jucatori[idx].tabla, stare.sac);
    const tabla = [...rez.tablaJucator];
    const i = tabla.findIndex(p => p !== null);
    const piesa = tabla[i];
    tabla[i] = null;

    const dupa = {
        ...actualizeazaJucator(stare, idx, { tabla: tabla }),
        sac: rez.sac,
        gramadaDecartare: [...stare.gramadaDecartare, piesa]
    };

    log(`${numeJucator(stare, idx)} a tras ${descrierePiesa(stare.sac[0])} si a decartat ${descrierePiesa(piesa)}`);
    return finalizeazaTura(dupa, idx);
}

//MESAJE DEBUG IN CONSOLA
const DEBUG = true;

function log(text)
{
    if (DEBUG) console.log(text);
}

function numeJucator(stare, idx)
{
    return stare.jucatori[idx].tip === 'om' ? `Jucator ${idx + 1}` : `Bot ${idx}`;
}

function descrierePiesa(piesa)
{
    return piesa.culoare ? `${piesa.valoare} ${piesa.culoare}` : `${piesa.valoare}`;
}