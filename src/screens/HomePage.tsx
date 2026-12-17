import { useMemo } from 'react'
import { useApp } from '../context/AppContext'
import { CinematicCivicHomepage } from '../components/CinematicCivicHomepage'
export default function HomePage({ onPost, canPost, employee }: { onPost: () => void; canPost: boolean; employee: boolean }) {
 const { posts } = useApp()
 const counts = useMemo<[number,number,number]>(() => [posts.length,new Set(posts.map(p=>p.ward)).size,posts.filter(p=>p.status==='Completed').length],[posts])
 return <CinematicCivicHomepage onPost={onPost} canPost={canPost} employee={employee} counts={counts}/>
}
