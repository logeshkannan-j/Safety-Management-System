package com.safety.safetysystem.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;
import jakarta.persistence.Lob;
import java.util.Base64;

@Entity
public class Incidents {

    @Id
    @GeneratedValue
    private int incidentid;

    private String date;
    private String time;
    private String location;

    @Lob
    private String description;

    private String category;
    private String injury;

    private String uploadedby;
    private String contactno;

    private String witnessdetails;

    @Lob
    private String actiontaken;

    private String status = "pending";
    

    // ---------------------------
    //  IMAGE FIELD (IMPORTANT)
    // ---------------------------
    @Lob
    @Column(columnDefinition = "LONGBLOB")
    private byte[] images;

    // Getter for DB image
    public byte[] getImages() {
        return images;
    }

    // Setter for DB image
    public void setImages(byte[] images) {
        this.images = images;
    }

    // Convert to Base64 for UI
    public String getImagesBase64() {
        if (images == null) return null;
        return Base64.getEncoder().encodeToString(images);
    }



    public String getStatus() {
        return status;
    }

    public void setStatus(String status) {
        this.status = status;
    }

    public String getActiontaken() {
        return actiontaken;
    }

    public void setActiontaken(String actiontaken) {
        this.actiontaken = actiontaken;
    }

    public String getWitnessdetails() {
        return witnessdetails;
    }

    public void setWitnessdetails(String witnessdetails) {
        this.witnessdetails = witnessdetails;
    }

    public String getContactno() {
        return contactno;
    }

    public void setContactno(String contactno) {
        this.contactno = contactno;
    }

    public String getUploadedby() {
        return uploadedby;
    }

    public void setUploadedby(String uploadedby) {
        this.uploadedby = uploadedby;
    }

    public String getInjury() {
        return injury;
    }

    public void setInjury(String injury) {
        this.injury = injury;
    }

    public String getCategory() {
        return category;
    }

    public void setCategory(String category) {
        this.category = category;
    }

    public String getDescription() {
        return description;
    }

    public void setDescription(String description) {
        this.description = description;
    }

    public String getLocation() {
        return location;
    }

    public void setLocation(String location) {
        this.location = location;
    }

    public String getTime() {
        return time;
    }

    public void setTime(String time) {
        this.time = time;
    }

    public String getDate() {
        return date;
    }

    public void setDate(String date) {
        this.date = date;
    }

    public int getIncidentid() {
        return incidentid;
    }

    public void setIncidentid(int incidentid) {
        this.incidentid = incidentid;
    }
}
