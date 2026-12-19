import HttpService, { type IHttpService } from '@/services/HttpService'
import BotPickStyle from '@/enums/botPickStyle'
import type PickRequest from '@/models/pickRequest'
import type Bot from '@/models/bot'
import type CreateLobbyRequest from '@/models/createLobbyRequest'
import type { LobbyNotificationPreferences } from '@/helpers/notificationSettings'

const controller = 'lobbies'

class LobbyService {
  private readonly _http: IHttpService

  constructor() {
    this._http = new HttpService(controller)
  }

  public async createLobby(request: CreateLobbyRequest): Promise<Lobby> {
    return this._http.post('', request)
  }

  /** The current user's live lobbies (tonight's), newest first. */
  public async getActiveLobbies(): Promise<Array<LobbySummary>> {
    return this._http.get('?active=true')
  }

  public async getLobbies(): Promise<Array<LobbySummary>> {
    return this._http.get('')
  }

  public async getLobbyByCode(code: string): Promise<Lobby> {
    return this._http.get('', code)
  }

  /** A live lobby, its chat and its feed, for a screen watching it without playing (the TV page). */
  public async watchLobby(code: string): Promise<WatchedLobby> {
    return this._http.get(code, 'watch')
  }

  /** The lobby's end-of-night awards. */
  public async getRecap(code: string): Promise<LobbyRecap> {
    return this._http.get(code, 'recap')
  }

  /** The current user's notification settings for this lobby. */
  public async getNotificationPreferences(code: string): Promise<LobbyNotificationPreferences> {
    return this._http.get(`${code}/member/me/notificationPreferences`)
  }

  public async updateNotificationPreferences(code: string, preferences: LobbyNotificationPreferences): Promise<LobbyNotificationPreferences> {
    return this._http.put(`${code}/member/me/notificationPreferences`, preferences)
  }

  public async getLobbyEventsById(lobbyId: string): Promise<Array<LobbyEvent>> {
    return this._http.get(`${lobbyId}/events`)
  }

  public async addBot(code: string, bot: Bot) {
    return this.joinLobbyByCode(code, bot.name, true, bot.botPickStyle)
  }

  public async joinLobbyByCode(code: string, name: string, isBot = false, botPickStyle?: BotPickStyle): Promise<Lobby> {
    return this._http.post(`${code}/join`, { name, isBot, botPickStyle })
  }

  public async makePick(code: string, pickRequest: PickRequest): Promise<LobbyMemberPick> {
    return this._http.post(`${code}/pick`, pickRequest)
  }

  public async removeLobbyMember(code: string, lobbyMemberId: string): Promise<void> {
    return this._http.delete(`${code}/member/${lobbyMemberId}`)
  }

  /** The host merges a duplicate spot into the original one: the original stays, on the duplicate's login. */
  public async mergeLobbyMembers(code: string, originalMemberId: string, duplicateMemberId: string): Promise<void> {
    return this._http.post(`${code}/member/${originalMemberId}/merge`, { duplicateMemberId })
  }

  public async removePick(code: string, pickId: string): Promise<void> {
    return this._http.delete(`${code}/pick/${pickId}`)
  }

  public async assignDrink(code: string, drinkId: string, recipientLobbyMemberId: string, message?: string): Promise<Drink> {
    return this._http.post(`${code}/drink/${drinkId}/assign`, { recipientLobbyMemberId, message })
  }

  public async changeName(code: string, newName: string): Promise<void> {
    return this._http.post(`${code}/changeName`, { newName })
  }

  public async sendMessage(code: string, message: Message): Promise<void> {
    return this._http.post(`${code}/message`, message)
  }

  public async leaveLobby(code: string): Promise<void> {
    return this._http.delete(`${code}/member/me`)
  }
}

export default new LobbyService()
