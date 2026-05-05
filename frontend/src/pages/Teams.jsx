import { useEffect, useState } from "react";
import api from "../api/client";
import { useAuth } from "../auth/AuthContext";

export default function Teams() {
  const { user } = useAuth();
  
  const [teams, setTeams] = useState([]);
  const [invitations, setInvitations] = useState([]);
  
  // State for creating a team
  const [newTeamName, setNewTeamName] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  
  // State for selected team (to view members)
  const [selectedTeam, setSelectedTeam] = useState(null);
  const [members, setMembers] = useState([]);
  const [inviteEmail, setInviteEmail] = useState("");
  const [isInviting, setIsInviting] = useState(false);

  const loadData = async () => {
    try {
      const [teamsRes, invRes] = await Promise.all([
        api.get("/teams/"),
        api.get("/teams/invitations/pending")
      ]);
      setTeams(teamsRes.data || []);
      setInvitations(invRes.data || []);
    } catch (err) {
      console.error("Failed to load teams data", err);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const createTeam = async () => {
    if (!newTeamName.trim()) return;
    try {
      setIsCreating(true);
      await api.post("/teams/", { name: newTeamName.trim() });
      setNewTeamName("");
      loadData();
    } catch (err) {
      alert("Failed to create team");
    } finally {
      setIsCreating(false);
    }
  };

  const handleInvite = async () => {
    if (!selectedTeam || !inviteEmail.trim()) return;
    try {
      setIsInviting(true);
      await api.post(`/teams/${selectedTeam.id}/invite`, { email: inviteEmail.trim() });
      setInviteEmail("");
      alert("Invitation sent successfully!");
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to send invitation");
    } finally {
      setIsInviting(false);
    }
  };

  const loadMembers = async (team) => {
    setSelectedTeam(team);
    try {
      const res = await api.get(`/teams/${team.id}/members`);
      setMembers(res.data || []);
    } catch (err) {
      console.error("Failed to load members", err);
    }
  };

  const removeMember = async (userId) => {
    if (!window.confirm("Are you sure you want to remove this member?")) return;
    try {
      await api.delete(`/teams/${selectedTeam.id}/members/${userId}`);
      setMembers(members.filter(m => m.user_id !== userId));
    } catch (err) {
      alert(err.response?.data?.detail || "Failed to remove member");
    }
  };

  const handleInvitation = async (memberId, action) => {
    try {
      await api.post(`/teams/invitations/${memberId}/${action}`);
      loadData(); // Reload teams and invitations
    } catch (err) {
      alert(`Failed to ${action} invitation`);
    }
  };

  return (
    <div style={{ padding: "40px", fontFamily: "'Inter', sans-serif", background: "#f4f7fe", minHeight: "100vh" }}>
      <div style={{ marginBottom: "40px" }}>
        <h1 style={{ margin: 0, color: "#1b2559", fontSize: "32px", fontWeight: "700" }}>Team Collaboration</h1>
        <p style={{ margin: "8px 0 0", color: "#a3aed0", fontSize: "16px" }}>Manage your teams, invite members, and collaborate.</p>
      </div>

      <div style={{ display: "grid", gridTemplateColumns: selectedTeam ? "1fr 1fr" : "1fr", gap: "24px" }}>
        
        {/* Left Column: Teams & Invitations */}
        <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
          
          {/* Pending Invitations Section */}
          {invitations.length > 0 && (
            <div style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
              <h3 style={{ margin: "0 0 16px", color: "#1b2559" }}>Pending Invitations</h3>
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {invitations.map(inv => (
                  <div key={inv.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "16px", border: "1px solid #e0e5f2", borderRadius: "12px" }}>
                    <div>
                      <div style={{ fontWeight: "600", color: "#1b2559" }}>{inv.team_name}</div>
                      <div style={{ fontSize: "12px", color: "#a3aed0", marginTop: "4px" }}>Invited to be a {inv.role}</div>
                    </div>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button onClick={() => handleInvitation(inv.id, "accept")} style={{ background: "#01B574", color: "white", border: "none", padding: "8px 16px", borderRadius: "8px", cursor: "pointer", fontWeight: "500" }}>Accept</button>
                      <button onClick={() => handleInvitation(inv.id, "decline")} style={{ background: "#fee2e2", color: "#ef4444", border: "none", padding: "8px 16px", borderRadius: "8px", cursor: "pointer", fontWeight: "500" }}>Decline</button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Create Team Section */}
          <div style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
            <h3 style={{ margin: "0 0 16px", color: "#1b2559" }}>Create a New Team</h3>
            <div style={{ display: "flex", gap: "12px" }}>
              <input 
                placeholder="Enter team name..." 
                value={newTeamName} 
                onChange={(e) => setNewTeamName(e.target.value)} 
                style={{ flex: 1, padding: "12px 16px", borderRadius: "8px", border: "1px solid #e0e5f2", outline: "none", fontSize: "14px" }}
              />
              <button 
                onClick={createTeam} 
                disabled={isCreating || !newTeamName.trim()}
                style={{ background: "#4318FF", color: "white", border: "none", padding: "12px 24px", borderRadius: "8px", cursor: "pointer", fontWeight: "600", opacity: (!newTeamName.trim() || isCreating) ? 0.6 : 1 }}
              >
                {isCreating ? "Creating..." : "Create Team"}
              </button>
            </div>
          </div>

          {/* Your Teams Section */}
          <div style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
            <h3 style={{ margin: "0 0 16px", color: "#1b2559" }}>Your Teams</h3>
            {teams.length === 0 ? (
              <p style={{ color: "#a3aed0" }}>You are not part of any teams yet.</p>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "12px" }}>
                {teams.map((team) => {
                  const isOwner = team.owner_id === user?.id;
                  const isSelected = selectedTeam?.id === team.id;
                  return (
                    <div 
                      key={team.id} 
                      onClick={() => loadMembers(team)}
                      style={{ 
                        padding: "16px", 
                        border: isSelected ? "2px solid #4318FF" : "1px solid #e0e5f2", 
                        borderRadius: "12px", 
                        cursor: "pointer",
                        background: isSelected ? "#f4f7fe" : "transparent",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center"
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: "600", color: "#1b2559", fontSize: "16px" }}>{team.name}</div>
                        <div style={{ fontSize: "12px", color: "#a3aed0", marginTop: "4px" }}>
                          {isOwner ? "Owner" : "Member"} • Created {new Date(team.created_at).toLocaleDateString()}
                        </div>
                      </div>
                      <div style={{ color: "#4318FF", fontSize: "20px" }}>→</div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Team Management (visible when a team is selected) */}
        {selectedTeam && (
          <div style={{ display: "flex", flexDirection: "column", gap: "24px" }}>
            
            <div style={{ background: "white", padding: "24px", borderRadius: "16px", boxShadow: "0 4px 20px rgba(0,0,0,0.03)" }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "24px", borderBottom: "1px solid #e0e5f2", paddingBottom: "16px" }}>
                <div>
                  <h2 style={{ margin: 0, color: "#1b2559", fontSize: "24px" }}>{selectedTeam.name}</h2>
                  <p style={{ margin: "4px 0 0", color: "#a3aed0", fontSize: "14px" }}>Team Members</p>
                </div>
                <button onClick={() => setSelectedTeam(null)} style={{ background: "transparent", border: "1px solid #e0e5f2", padding: "8px 12px", borderRadius: "8px", cursor: "pointer", color: "#1b2559" }}>Close</button>
              </div>

              {/* Invite Member Form (Only Owners) */}
              {selectedTeam.owner_id === user?.id && (
                <div style={{ marginBottom: "24px", padding: "16px", background: "#f4f7fe", borderRadius: "12px" }}>
                  <div style={{ fontWeight: "600", color: "#1b2559", marginBottom: "12px" }}>Invite new member</div>
                  <div style={{ display: "flex", gap: "12px" }}>
                    <input 
                      type="email"
                      placeholder="Email address..." 
                      value={inviteEmail} 
                      onChange={(e) => setInviteEmail(e.target.value)} 
                      style={{ flex: 1, padding: "10px 16px", borderRadius: "8px", border: "1px solid #e0e5f2", outline: "none", fontSize: "14px" }}
                    />
                    <button 
                      onClick={handleInvite} 
                      disabled={isInviting || !inviteEmail.trim()}
                      style={{ background: "#4318FF", color: "white", border: "none", padding: "10px 20px", borderRadius: "8px", cursor: "pointer", fontWeight: "600", opacity: (!inviteEmail.trim() || isInviting) ? 0.6 : 1 }}
                    >
                      {isInviting ? "Sending..." : "Send Invite"}
                    </button>
                  </div>
                </div>
              )}

              {/* Members List */}
              <div style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                {members.map(member => (
                  <div key={member.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingBottom: "16px", borderBottom: "1px solid #f4f7fe" }}>
                    <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                      <div style={{ width: "40px", height: "40px", borderRadius: "50%", background: "#4318FF15", color: "#4318FF", display: "flex", alignItems: "center", justifyContent: "center", fontWeight: "bold", fontSize: "18px" }}>
                        {member.email.charAt(0).toUpperCase()}
                      </div>
                      <div>
                        <div style={{ fontWeight: "500", color: "#1b2559" }}>{member.email}</div>
                        <div style={{ display: "flex", gap: "8px", alignItems: "center", marginTop: "4px" }}>
                          <span style={{ fontSize: "12px", background: member.role === "owner" ? "#ffb54720" : "#e0e5f2", color: member.role === "owner" ? "#ffb547" : "#a3aed0", padding: "2px 8px", borderRadius: "4px", fontWeight: "600", textTransform: "capitalize" }}>
                            {member.role}
                          </span>
                          <span style={{ fontSize: "12px", color: member.status === "accepted" ? "#01b574" : "#f59e0b", fontWeight: "500", textTransform: "capitalize" }}>
                            {member.status}
                          </span>
                        </div>
                      </div>
                    </div>
                    
                    {selectedTeam.owner_id === user?.id && member.user_id !== user?.id && (
                      <button 
                        onClick={() => removeMember(member.user_id)}
                        style={{ color: "#ef4444", background: "transparent", border: "1px solid #fee2e2", padding: "6px 12px", borderRadius: "6px", cursor: "pointer", fontSize: "12px", fontWeight: "500" }}
                      >
                        Remove
                      </button>
                    )}
                  </div>
                ))}
              </div>

            </div>
          </div>
        )}
      </div>
    </div>
  );
}
