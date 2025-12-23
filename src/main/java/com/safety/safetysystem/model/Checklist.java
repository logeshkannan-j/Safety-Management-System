package com.safety.safetysystem.model;

import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.Id;

@Entity
public class Checklist {
	 @Id
	    @GeneratedValue
	    private int id;

	    private String location;
	    private String pressureGauge;
	    private String pinSeal;
	    private String hoseCondition;
	    private String mounting;
	    private String validity;

	    public int getId() {
	        return id;
	    }

	    public void setId(int id) {
	        this.id = id;
	    }

	    public String getLocation() {
	        return location;
	    }

	    public void setLocation(String location) {
	        this.location = location;
	    }

	    public String getPressureGauge() {
	        return pressureGauge;
	    }

	    public void setPressureGauge(String pressureGauge) {
	        this.pressureGauge = pressureGauge;
	    }

	    public String getPinSeal() {
	        return pinSeal;
	    }

	    public void setPinSeal(String pinSeal) {
	        this.pinSeal = pinSeal;
	    }

	    public String getHoseCondition() {
	        return hoseCondition;
	    }

	    public void setHoseCondition(String hoseCondition) {
	        this.hoseCondition = hoseCondition;
	    }

	    public String getMounting() {
	        return mounting;
	    }

	    public void setMounting(String mounting) {
	        this.mounting = mounting;
	    }

	    public String getValidity() {
	        return validity;
	    }

	    public void setValidity(String validity) {
	        this.validity = validity;
	    }
}
