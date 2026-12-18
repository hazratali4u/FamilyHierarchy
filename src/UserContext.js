import { createContext, useContext } from 'react'

const UserContext = createContext(null)

export function useUserData() {
  return useContext(UserContext)
}

export default UserContext
