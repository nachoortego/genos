"""Geocodifica las localidades de los ensayos de SoyVAR con Nominatim.

Uso (desde la raíz del repo):

    python3 -I analysis/geocodificar.py

Lee las localidades de data/raw/soyvar-limpio/*.csv y escribe
data/localidades.csv. Respeta la política de Nominatim: 1 pedido por segundo y
un User-Agent genérico, sin datos personales. Las filas que ya están en
data/localidades.csv con revisada=true no se vuelven a pedir.

La provincia de cada localidad la fija la tabla PROVINCIA (SoyVAR no la trae).
Las que no se pudieron fijar con certeza, por nombre ambiguo o porque no se
reconoce el lugar, quedan con confianza "baja" y una nota para revisión humana.
"""

import csv
import glob
import json
import os
import time
import urllib.parse
import urllib.request

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SALIDA = os.path.join(RAIZ, "data", "localidades.csv")
UA = "genos-geocodificacion/0.1"

BA, CBA, SF, ER = "Buenos Aires", "Córdoba", "Santa Fe", "Entre Ríos"
SDE, SAL, TUC, CHA = "Santiago del Estero", "Salta", "Tucumán", "Chaco"

# nombre en SoyVAR -> (nombre para buscar, provincia, nota si es dudosa)
PROVINCIA = {
    "9 DE JULIO": ("Nueve de Julio", BA, None),
    "ADELIA MARÍA": ("Adelia María", CBA, None),
    "ALBERDI": ("Juan Bautista Alberdi", TUC, "Ambigua: se eligió Tucumán por los GM 7-8 y el código LCH (La Cocha)"),
    "AMÉRICA": ("América", BA, None),
    "ANGUIL": ("Anguil", "La Pampa", None),
    "ARIAS": ("Arias", CBA, None),
    "ARROYO DULCE": ("Arroyo Dulce", BA, None),
    "AVELLANEDA": ("Avellaneda", SF, None),
    "AYERZA": ("Ayerza", None, "No se reconoce el lugar; GM 4"),
    "BALCARCE": ("Balcarce", BA, None),
    "BALNEARIA": ("Balnearia", CBA, None),
    "BANDERA": ("Bandera", SDE, None),
    "BARRANCAS": ("Barrancas", SF, None),
    "BARROW": ("Tres Arroyos", BA, "Chacra Experimental Barrow, en Tres Arroyos: se usan las coordenadas de Tres Arroyos"),
    "BELLOCQ": ("Bellocq", BA, None),
    "BENGOLEA": ("Bengolea", CBA, None),
    "BERROTARÁN": ("Berrotarán", CBA, None),
    "BOLIVAR": ("San Carlos de Bolívar", BA, None),
    "BRAGADO": ("Bragado", BA, None),
    "C DEL URUGUAY": ("Concepción del Uruguay", ER, None),
    "CAMILO ALDAO": ("Camilo Aldao", CBA, None),
    "CAP DE LOS REMEDIOS": ("Capilla de los Remedios", CBA, None),
    "CARMEN DE ARECO": ("Carmen de Areco", BA, None),
    "CASILDA": ("Casilda", SF, None),
    "CAVANAGH": ("Cavanagh", SF, None),
    "CAÑETE": ("Cañete", None, "No se reconoce el lugar; GM 6 a 8 (norte)"),
    "CHACABUCO": ("Chacabuco", BA, None),
    "CHALACEA": ("Chalacea", CBA, None),
    "CHIVILCOY": ("Chivilcoy", BA, None),
    "CNEL PRINGLES": ("Coronel Pringles", BA, None),
    "CNEL SUAREZ": ("Coronel Suárez", BA, None),
    "CONESA": ("Conesa", BA, None),
    "CORRAL DE BUSTOS": ("Corral de Bustos", CBA, None),
    "CORRIENTES": ("Corrientes", "Corrientes", None),
    "CTE GRANVILLE": ("Comandante Granville", None, "No se reconoce el lugar; GM 4"),
    "DESPEÑADEROS": ("Despeñaderos", CBA, None),
    "EL COLORADO": ("El Colorado", "Formosa", None),
    "EMBARCACIÓN": ("Embarcación", SAL, None),
    "ESPERANZA": ("Esperanza", SF, None),
    "EST ARAOZ": ("Estación Aráoz", TUC, None),
    "FONTEZUELA": ("Fontezuela", BA, None),
    "FRAGA": ("Fraga", "San Luis", None),
    "GANCEDO": ("Gancedo", CHA, None),
    "GRAL ALMADA": ("General Almada", None, "No se reconoce el lugar; códigos GAL y GDA, GM 3 a 6"),
    "GRAL CAMPOS": ("General Campos", ER, None),
    "GRAL DEHEZA": ("General Deheza", CBA, None),
    "GRAL PICO": ("General Pico", "La Pampa", None),
    "GRAL VILLEGAS": ("General Villegas", BA, None),
    "HERNANDO": ("Hernando", CBA, None),
    "HERRERA": ("Herrera", SDE, "Ambigua: se eligió Santiago del Estero; el código CUR de 2019/20 no se reconoce"),
    "HUINCA RENANCÓ": ("Huinca Renancó", CBA, None),
    "INRIVILLE": ("Inriville", CBA, None),
    "JESUS MARÍA": ("Jesús María", CBA, None),
    "JOAQUÍN V GONZALEZ": ("Joaquín V. González", SAL, None),
    "JOVITA": ("Jovita", CBA, None),
    "JUNÍN": ("Junín", BA, None),
    "JUSTINIANO POSSE": ("Justiniano Posse", CBA, None),
    "LA CARLOTA": ("La Carlota", CBA, None),
    "LA CRUZ": ("La Cruz", "Corrientes", "Ambigua: se eligió Corrientes por los GM 6 a 8"),
    "LA PUERTA": ("La Puerta", CBA, "Ambigua: se eligió Córdoba por los GM 4"),
    "LA TOMA": ("La Toma", "San Luis", None),
    "LABORDE": ("Laborde", CBA, None),
    "LABOULAYE": ("Laboulaye", CBA, None),
    "LAS LAJITAS": ("Las Lajitas", SAL, None),
    "LAS MOJARRAS": ("Manfredi", CBA, "El código es MAN: se asumió el campo de INTA Manfredi"),
    "LEONES": ("Leones", CBA, None),
    "LOBOS": ("Lobos", BA, None),
    "MACOMITAS": ("Macomitas", TUC, None),
    "MALABRIGO": ("Malabrigo", SF, None),
    "MANFREDI": ("Manfredi", CBA, None),
    "MARCOS JUÁREZ": ("Marcos Juárez", CBA, None),
    "MATTALDI": ("Mattaldi", CBA, None),
    "MERCEDES": ("Mercedes", "Corrientes", "Ambigua: se eligió Corrientes por los GM 5 a 8"),
    "METÁN": ("San José de Metán", SAL, None),
    "MIRAMAR": ("Miramar", CBA, "Ambigua: se eligió Córdoba (Mar Chiquita) por los GM 4"),
    "MONJE": ("Monje", SF, None),
    "MONTE BUEY": ("Monte Buey", CBA, None),
    "MONTE CRISTO": ("Monte Cristo", CBA, None),
    "NUEVO TORINO": ("Nuevo Torino", SF, None),
    "OLIVEROS": ("Oliveros", SF, None),
    "ORTIZ BASUALDO": ("Ortiz Basualdo", BA, None),
    "PARANÁ": ("Paraná", ER, None),
    "PERGAMINO": ("Pergamino", BA, None),
    "PLA": ("Pla", BA, None),
    "PORTEÑA": ("Porteña", CBA, None),
    "QUIMILI": ("Quimilí", SDE, None),
    "RAFAELA": ("Rafaela", SF, None),
    "ROJAS": ("Rojas", BA, None),
    "ROVERSI": ("Roversi", SDE, None),
    "RUFINO": ("Rufino", SF, None),
    "RÍO CUARTO": ("Río Cuarto", CBA, None),
    "SACHAYOJ": ("Sachayoj", SDE, None),
    "SAENZ PEÑA": ("Presidencia Roque Sáenz Peña", CHA, None),
    "SALADILLO": ("Saladillo", BA, None),
    "SALTO": ("Salto", BA, None),
    "SAN ANTONIO DE ARECO": ("San Antonio de Areco", BA, None),
    "SAN FRANCISCO": ("San Francisco", CBA, None),
    "SAN JUSTO": ("San Justo", SF, None),
    "SANCTI SPIRITU": ("Sancti Spiritu", SF, None),
    "TANDIL": ("Tandil", BA, None),
    "TOSTADO": ("Tostado", SF, None),
    "TRES ARROYOS": ("Tres Arroyos", BA, None),
    "VALDES": ("Valdés", BA, "Ambigua: se eligió Valdés (25 de Mayo, Buenos Aires)"),
    "VENADO TUERTO": ("Venado Tuerto", SF, None),
    "VICTORIA": ("Victoria", ER, None),
    "VICUÑA MACKENNA": ("Vicuña Mackenna", CBA, None),
    "VIEDMA": ("Viedma", "Río Negro", None),
    "VILLA AMELIA": ("Villa Amelia", SF, None),
    "VILLA CAÑAS": ("Villa Cañas", SF, None),
    "VILLA DEL TOTORAL": ("Villa del Totoral", CBA, None),
    "VILLA MARIA": ("Villa María", CBA, None),
    "VILLA MERCEDES": ("Villa Mercedes", "San Luis", None),
}

# Correcciones a mano de la búsqueda estructurada, verificadas con una búsqueda
# libre en Nominatim el 28/11/2026: nombre -> (lat, lon, provincia, confianza, nota).
CORRECCIONES = {
    "9 DE JULIO": (-35.44447, -60.88417, BA, "alta",
                   "La búsqueda por ciudad devolvía una calle del conurbano"),
    "PLA": (-35.12245, -60.22104, BA, "alta",
            "Plá, partido de Alberti; la búsqueda por ciudad devolvía Mar del Plata"),
    "AYERZA": (-33.83994, -60.55937, BA, "media",
               "Se asumió Eco Aldea Ayerza, partido de Pergamino (GM 4)"),
    "CTE GRANVILLE": (-33.45640, -65.88438, "San Luis", "media",
                      "Comandante Granville, Coronel Pringles, San Luis (GM 4, cerca de Fraga)"),
    "GRAL ALMADA": (-32.83888, -58.80530, ER, "media",
                    "General Almada, departamento Gualeguaychú"),
}

COLUMNAS = ["nombre", "provincia", "lat", "lon", "confianza", "fuente_geo", "revisada", "nota"]


def localidades():
    nombres = set()
    for archivo in sorted(glob.glob(os.path.join(RAIZ, "data", "raw", "soyvar-limpio", "*.csv"))):
        with open(archivo, encoding="utf-8-sig", newline="") as f:
            for fila in csv.DictReader(f):
                nombres.add(" ".join(fila["localidad"].split()))
    return sorted(nombres)


def buscar(nombre, provincia):
    params = {"format": "jsonv2", "countrycodes": "ar", "limit": "5"}
    if provincia:
        params.update({"city": nombre, "state": provincia, "country": "Argentina"})
    else:
        params["q"] = f"{nombre}, Argentina"
    url = "https://nominatim.openstreetmap.org/search?" + urllib.parse.urlencode(params)
    pedido = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(pedido, timeout=30) as r:
        return json.load(r)


def main():
    previas = {}
    if os.path.exists(SALIDA):
        with open(SALIDA, encoding="utf-8", newline="") as f:
            previas = {r["nombre"]: r for r in csv.DictReader(f)}

    salida = []
    for nombre in localidades():
        previa = previas.get(nombre)
        if previa and previa["revisada"] == "true":
            salida.append(previa)
            continue
        if nombre in CORRECCIONES:
            lat, lon, provincia, confianza, nota = CORRECCIONES[nombre]
            salida.append({"nombre": nombre, "provincia": provincia, "lat": f"{lat:.5f}",
                           "lon": f"{lon:.5f}", "confianza": confianza, "fuente_geo": "nominatim:manual",
                           "revisada": "false", "nota": nota})
            continue
        if nombre not in PROVINCIA:
            salida.append({**dict.fromkeys(COLUMNAS, ""), "nombre": nombre, "confianza": "baja",
                           "revisada": "false", "nota": "Falta en la tabla PROVINCIA"})
            continue
        busqueda, provincia, nota = PROVINCIA[nombre]
        resultados = buscar(busqueda, provincia)
        time.sleep(1.1)
        if not resultados and provincia:
            # Algunos parajes no son "city": se reintenta con búsqueda libre.
            resultados = buscar(f"{busqueda}, {provincia}", None)
            time.sleep(1.1)
        fila = {**dict.fromkeys(COLUMNAS, ""), "nombre": nombre, "provincia": provincia or "",
                "revisada": "false", "nota": nota or ""}
        if resultados:
            r = resultados[0]
            fila.update({
                "lat": f"{float(r['lat']):.5f}",
                "lon": f"{float(r['lon']):.5f}",
                "fuente_geo": f"nominatim:{r.get('osm_type', '')}/{r.get('osm_id', '')}",
                "confianza": "baja" if nota or not provincia else "alta",
            })
            if not provincia:
                fila["provincia"] = r.get("display_name", "").split(", ")[-3] if r.get("display_name") else ""
        else:
            fila.update({"confianza": "baja", "nota": (nota + ". " if nota else "") + "Nominatim no encontró nada"})
        print(f"{nombre:24} {fila['provincia']:20} {fila['lat']:>10} {fila['lon']:>10} {fila['confianza']}")
        salida.append(fila)

    with open(SALIDA, "w", encoding="utf-8", newline="") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNAS, lineterminator="\n")
        w.writeheader()
        w.writerows(salida)
    dudosas = [f for f in salida if f["confianza"] != "alta"]
    print(f"\n{len(salida)} localidades, {len(dudosas)} para revisar.")


if __name__ == "__main__":
    main()
