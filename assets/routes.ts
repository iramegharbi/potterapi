
import type { Request, Response } from 'express'
import { routeTypes, langs } from './consts.js'

// Imports fixes des données officielles
// Ces imports permettent à Vercel d'inclure les fichiers nécessaires.
import livresBase from './data/basefiles/books.js'
import personnagesBase from './data/basefiles/characters.js'
import maisonsBase from './data/basefiles/houses.js'
import sortsBase from './data/basefiles/spells.js'

// Traductions françaises officielles
import livresFR from './data/fr/books.fr.js'
import personnagesFR from './data/fr/characters.fr.js'
import maisonsFR from './data/fr/houses.fr.js'
import sortsFR from './data/fr/spells.fr.js'

type DataItem = Record<string, any>

interface RouteParams {
    req: Request
    res: Response
    data: DataItem[]
}

// Données de base de PotterAPI
const donneesBase: Record<string, DataItem[]> = {
    books: livresBase,
    characters: personnagesBase,
    houses: maisonsBase,
    spells: sortsBase
}

// Traductions françaises de PotterAPI
const donneesFrancaises: Record<string, DataItem[]> = {
    books: livresFR,
    characters: personnagesFR,
    houses: maisonsFR,
    spells: sortsFR
}

// Gestion des paramètres :
// recherche, index, pagination et nombre maximum d'éléments
const routeParamsAndReturn = ({
    req,
    res,
    data
}: RouteParams) => {
    const { type: routeType } = req.params
    const { search } = req.query

    const index = parseInt(req.query.index as string)
    const max = parseInt(req.query.max as string)

    const page = req.query.page
        ? parseInt(req.query.page as string) || 1
        : undefined

    // Recherche par nom, titre ou sort
    if (isNaN(index) && search) {
        data = data.filter(item =>
            String(item[routeTypes[routeType].searchBy])
                .toLowerCase()
                .includes(
                    (search as string)
                        .trim()
                        .toLowerCase()
                )
        )
    }

    // Récupération d'un élément grâce à son index
    if (!isNaN(index)) {
        if (index >= 0 && index < data.length) {
            return res.status(200).json(data[index])
        }

        throw new Error('Invalid Index')
    }

    // Pagination : ?max=10&page=2
    if (max && page) {
        if (
            page <= Math.ceil(data.length / max) &&
            page > 0 &&
            max > 0
        ) {
            return res.status(200).json(
                data.slice(
                    max * (page - 1),
                    max * page
                )
            )
        }

        throw new Error('Invalid Params')
    }

    // Limitation : ?max=10
    if (max && !page) {
        if (max > 0) {
            return res.status(200).json(
                data.slice(0, max)
            )
        }

        throw new Error(
            'Parameter "max" should be greater than 0'
        )
    }

    // Retour de toutes les données
    return res.status(200).json(data)
}

// Chargement des données
const getFileData = async (
    lang: string,
    routeType: string
): Promise<DataItem[]> => {

    let referenceData: DataItem[]
    let rawData: DataItem[]

    if (lang === 'fr') {
        // Données françaises chargées avec des imports fixes
        // pour éviter les erreurs de modules sur Vercel.
        referenceData = donneesBase[routeType]
        rawData = donneesFrancaises[routeType]

    } else {
        // Comportement d'origine pour les autres langues
        const reference = await import(
            `../assets/data/basefiles/${routeType}.js`
        )

        const traduction = await import(
            `../assets/data/${lang}/${routeType}.${lang}.js`
        )

        referenceData = reference.default
        rawData = traduction.default
    }

    // Fusion entre les données de base et la traduction
    // en conservant les index officiels.
    return rawData.map((item, i) => ({
        ...referenceData[i],
        ...item,
        index: i
    }))
}

// Routes : /fr/characters, /fr/books, etc.
export const routeStructure = async (
    req: Request,
    res: Response
) => {
    const {
        type: routeType,
        lang
    } = req.params

    if (!Object.keys(routeTypes).includes(routeType)) {
        return res.status(404).json({
            error: 'Invalid type of data'
        })
    }

    if (!Object.keys(langs).includes(lang)) {
        return res.status(404).json({
            error: 'Invalid language'
        })
    }

    try {
        const data = await getFileData(
            lang,
            routeType
        )

        return routeParamsAndReturn({
            req,
            res,
            data
        })

    } catch (err) {
        const {
            message,
            code
        } = err as {
            message?: string
            code?: string
        }

        return res.status(404).json({
            error: message || code
        })
    }
}

// Récupération d'un élément aléatoire
// Exemple : /fr/characters/random
export const pickRandomItem = async (
    req: Request,
    res: Response
) => {
    const {
        lang,
        type: routeType
    } = req.params

    if (!Object.keys(routeTypes).includes(routeType)) {
        return res.status(404).json({
            error: 'Invalid type of data'
        })
    }

    if (!Object.keys(langs).includes(lang)) {
        return res.status(404).json({
            error: 'Invalid language'
        })
    }

    try {
        const data = await getFileData(
            lang,
            routeType
        )

        return res.status(200).json(
            data[
                Math.floor(
                    Math.random() * data.length
                )
            ]
        )

    } catch (err) {
        const {
            message,
            code
        } = err as {
            message?: string
            code?: string
        }

        return res.status(404).json({
            error: message || code
        })
    }
}

// Informations sur une langue
// Exemple : /fr
export const pureLangRoute = (
    req: Request,
    res: Response
) => {
    const { lang } = req.params

    if (!Object.keys(langs).includes(lang)) {
        return res.status(404).json({
            error: 'Invalid language'
        })
    }

    return res.status(200).json({
        message: langs[lang].message,
        lang,
        langName: langs[lang].fullName,
        routes: Object.keys(routeTypes).map(
            type => `/${lang}/${type}`
        ),
        languagesAvailable: Object.keys(langs)
    })
}

// Page d'accueil de l'API
export const homePage = (
    req: Request,
    res: Response
) => {
    return res.status(200).json({
        message:
            'This is PotterAPI, a REST API that stores images and information about Harry Potter characters, books and spells. For more info about the routes and query params, visit the github repo.',
        repo: 'https://github.com/fedeperin/potterapi',
        languages: Object.keys(langs)
    })
}
