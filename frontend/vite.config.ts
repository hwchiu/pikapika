export default {
 build:{rollupOptions:{output:{manualChunks(id:string){
 if(id.includes('@firebase/firestore'))return 'firestore'
 if(id.includes('@firebase/auth'))return 'auth'
 if(id.includes('react-dom'))return 'react'
 }}}}
}
